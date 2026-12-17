import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import OperationalTable, { OperationalView } from './OperationalView';
import { bandDeviation, idleDays, sampleSeries } from './chartData';

describe('operational charts', () => {
  it('keeps outliers and a missing reading when reducing a long series', () => {
    const points = Array.from({ length: 4000 }, (_, time) => ({ time, value: 1 }));
    points[155].value = -19;
    points[157].value = 25;
    points[159].value = null;
    const sampled = sampleSeries(points);
    expect(sampled.length).toBeLessThanOrEqual(480);
    expect(sampled).toContain(points[155]);
    expect(sampled).toContain(points[157]);
    expect(sampled).toContain(points[159]);
    expect(sampled.at(0)).toBe(points.at(0));
    expect(sampled.at(-1)).toBe(points.at(-1));
  });

  it('uses recorded idle days for the baseline and leaves missing days blank', () => {
    const points = idleDays([
      { startAt: '2026-11-01T20:00:00Z', durationMin: 60 },
      { startAt: '2026-11-04T08:00:00Z', durationMin: 180 },
    ]);
    expect(points.map((point) => point.value)).toEqual([-1, null, 1]);
    expect(new Date(points[0].time).toISOString().slice(0, 10)).toBe('2026-11-02');
    expect([bandDeviation(2, 3, 6), bandDeviation(5, 3, 6), bandDeviation(8, 3, 6)]).toEqual([
      -1, 0, 2,
    ]);
    expect(bandDeviation(null, 3, 6)).toBeNull();
  });

  it('keeps the shared truck filter and opens a ranked row from Chart View', async () => {
    const open = vi.fn();
    function Surface() {
      const [truck, setTruck] = useState('WB01');
      const all = [
        { label: 'WB01', value: 15 },
        { label: 'WB02', value: 28 },
      ];
      const rows = all.filter((row) => row.label === truck);
      return (
        <OperationalTable
          charts={() => [
            {
              title: 'Truck mileage',
              points: rows.map((row) => ({ ...row, onSelect: () => open(row.label) })),
            },
          ]}
          columns={[{ key: 'label', label: 'Truck' }]}
          rows={rows}
          toolbarExtra={
            <label>
              Truck filter
              <select value={truck} onChange={(event) => setTruck(event.target.value)}>
                {all.map((row) => (
                  <option key={row.label}>{row.label}</option>
                ))}
              </select>
            </label>
          }
        />
      );
    }
    render(<Surface />);
    fireEvent.click(screen.getByRole('button', { name: 'Chart View' }));
    expect(await screen.findByRole('figure', { name: 'Truck mileage' })).toBeInTheDocument();
    expect(screen.getByLabelText('Truck filter')).toHaveValue('WB01');
    fireEvent.change(screen.getByLabelText('Truck filter'), { target: { value: 'WB02' } });
    fireEvent.click(screen.getByRole('button', { name: /WB02/ }));
    expect(open).toHaveBeenCalledWith('WB02');
    fireEvent.click(screen.getByRole('button', { name: 'Table View' }));
    await waitFor(() => expect(screen.getByRole('cell', { name: 'WB02' })).toBeInTheDocument());
    expect(screen.getByLabelText('Truck filter')).toHaveValue('WB02');
  });

  it('paints both sides of the zero baseline in the rendered time series', async () => {
    // jsdom lays nothing out. Recharts <3.11 sizes ResponsiveContainer from
    // getBoundingClientRect; 3.11+ reads clientWidth/clientHeight. Stub both, since
    // CI installs without a lockfile and gets whichever ^3 is newest.
    const stubs = [
      vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockReturnValue(new DOMRect(0, 0, 720, 290)),
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(720),
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(290),
    ];
    try {
      const { container } = render(
        <OperationalView
          initialMode="chart"
          charts={() => [
            {
              type: 'area',
              title: 'Diesel vs expected',
              unit: 'L',
              positive: 'Over expected',
              negative: 'Under expected',
              points: [
                { time: Date.UTC(2026, 10, 3), value: -5 },
                { time: Date.UTC(2026, 10, 4), value: 20 },
              ],
            },
          ]}
        />,
      );
      await waitFor(() => {
        const gradient = container.querySelector('linearGradient[gradientUnits="userSpaceOnUse"]');
        const baseline = container.querySelector('.recharts-reference-line line');
        expect(gradient).toBeInTheDocument();
        expect(baseline).toBeInTheDocument();
        expect(Number(baseline.getAttribute('y1'))).toBeCloseTo(
          (Number(gradient.getAttribute('y1')) + Number(gradient.getAttribute('y2'))) / 2,
        );
        expect(container.querySelector('.recharts-area-area')).toBeInTheDocument();
      });
    } finally {
      stubs.forEach((stub) => stub.mockRestore());
    }
  });
});
