import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import FairDnaList from './FairDnaList';
import { DrivingDnaService } from './DrivingDnaService';
import { PerformanceApi } from '../../api/performance';

vi.mock('./DrivingDnaService', () => ({
  DrivingDnaService: { getFairList: vi.fn(), getSubjects: vi.fn() },
}));
vi.mock('../../api/performance', () => ({
  PerformanceApi: { drivers: vi.fn(), vehicles: vi.fn() },
}));

const cell = (value, unit, source = 'measured') => ({ value, unit, source });
const perf = {
  drivers: [
    {
      driverId: 'd1',
      name: 'Ravi Kumar',
      vehicles: ['WB11S6362'],
      dnaScore: cell(72, 'score', 'estimated'),
      harshPer100Km: cell(3.4, 'per 100 km'),
      idlePct: cell(18.2, '%'),
    },
    {
      driverId: 'd3',
      name: 'Amer Jit',
      vehicles: [],
      dnaScore: { value: null, source: 'insufficient_data', reason: 'one day only' },
      harshPer100Km: cell(1.1, 'per 100 km'),
      idlePct: cell(9, '%'),
    },
  ],
};

const list = {
  kind: 'driver',
  subjects: [
    {
      id: 'd1',
      name: 'Ravi Kumar',
      totalKm: 1240.5,
      better: 1,
      worse: 2,
      compared: 5,
      metrics: [
        { key: 'overspeed', label: 'Overspeed above the road limit', grade: 'WORSE', ratio: 1.8 },
        { key: 'harshBrake', label: 'Harsh braking', grade: 'WORSE', ratio: 1.3 },
        { key: 'pace', label: 'Pace on this road', grade: 'BETTER', ratio: 0.9 },
        { key: 'harshAccel', label: 'Harsh acceleration', grade: null, ratio: 1.0 },
        { key: 'parkedIdling', label: 'Idle - parked', grade: null, ratio: 1.1 },
        { key: 'kmPerLitre', label: 'Fuel use vs expected', grade: null, ratio: null },
      ],
    },
    {
      id: 'd2',
      name: null,
      totalKm: 80,
      better: 0,
      worse: 0,
      compared: 0,
      metrics: [{ key: 'pace', label: 'Pace on this road', grade: null, ratio: null }],
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  DrivingDnaService.getFairList.mockResolvedValue(list);
  PerformanceApi.drivers.mockResolvedValue(perf);
});

describe('Fair comparison list', () => {
  it('lists every driver with their verdicts and recorded figures, and opens one on click', async () => {
    const onOpen = vi.fn();
    render(<FairDnaList kind="driver" days={30} onOpen={onOpen} />);

    const row = (await screen.findByText('Ravi Kumar')).closest('tr');
    expect(within(row).getByText('2 worse')).toBeInTheDocument();
    expect(within(row).getByText('1 better')).toBeInTheDocument();
    expect(within(row).getByText('5 of 6')).toBeInTheDocument();
    expect(await within(row).findByText('WB11S6362')).toBeInTheDocument();
    expect(within(row).getByText('72')).toBeInTheDocument();
    expect(within(row).getByText('18.2%')).toBeInTheDocument();
    // The biggest gap leads; the rest sit behind "+1".
    expect(within(row).getByText('+1')).toBeInTheDocument();
    expect(
      within(row).getByRole('button', {
        name: /Worse than peers on Overspeed above the road limit · 1\.8× peers, Harsh braking/,
      }),
    ).toBeInTheDocument();

    // The performance read takes IST days and the full page of rows.
    expect(PerformanceApi.drivers).toHaveBeenCalledWith(
      expect.objectContaining({
        from: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        to: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        limit: 200,
      }),
      expect.any(AbortSignal),
    );

    const quiet = screen.getByText('Driver not named').closest('tr');
    expect(within(quiet).getByText('Not enough driving')).toBeInTheDocument();

    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledWith('d1', 'Ravi Kumar');
  });

  it('narrows the rows to the search, by name or truck', async () => {
    render(<FairDnaList kind="driver" days={30} onOpen={vi.fn()} />);
    await screen.findByText('WB11S6362');
    const search = screen.getByLabelText('Search drivers');
    fireEvent.change(search, { target: { value: 's6362' } });
    expect(screen.getByText('Ravi Kumar')).toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(screen.queryByText('Ravi Kumar')).not.toBeInTheDocument();
    expect(screen.getByText('No driver matches the search')).toBeInTheDocument();
  });

  it('shows the recorded figures alone while the server does not serve the fair list', async () => {
    DrivingDnaService.getFairList.mockRejectedValue({ status: 404, message: 'Not found' });
    render(<FairDnaList kind="driver" days={30} onOpen={vi.fn()} />);

    const row = (await screen.findByText('Amer Jit')).closest('tr');
    expect(within(row).getByText('1.1')).toBeInTheDocument();
    expect(within(row).getByText('No truck in this period')).toBeInTheDocument();
    // A missing score is a dash with its reason, never 0.
    expect(within(row).getByText('one day only')).toBeInTheDocument();
    expect(screen.getByText(/Like-for-like results against peers/)).toBeInTheDocument();
    expect(screen.queryByText('Km matched')).not.toBeInTheDocument();
  });

  it('falls back to the roster when neither read is served', async () => {
    DrivingDnaService.getFairList.mockRejectedValue({ status: 404, message: 'Not found' });
    PerformanceApi.drivers.mockRejectedValue({ status: 404, message: 'Not found' });
    DrivingDnaService.getSubjects.mockResolvedValue([{ id: 'd9', name: 'Asha' }]);
    const onOpen = vi.fn();
    render(<FairDnaList kind="driver" days={30} onOpen={onOpen} />);

    expect(await screen.findByText('Asha')).toBeInTheDocument();
    expect(screen.getByText(/Results per driver appear in this table/)).toBeInTheDocument();
    expect(screen.queryByText('DNA score')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open the comparison for Asha' }));
    expect(onOpen).toHaveBeenCalledWith('d9', 'Asha');
  });
});
