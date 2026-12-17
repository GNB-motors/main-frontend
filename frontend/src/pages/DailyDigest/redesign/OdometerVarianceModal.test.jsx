import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OdometerVarianceModal from './OdometerVarianceModal';

describe('OdometerVarianceModal', () => {
  it('renders vehicle odometer variance details including covered span without throwing', () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <OdometerVarianceModal
          item={{
            id: 'WB11F0362',
            name: 'WB11F0362',
            score: '+197 km',
            from: '2026-12-04',
            to: '2026-12-17',
            usage: {
              truth: {
                odometerKm: 1324,
                groundKm: 1112,
                gapKm: 212,
                unexplainedKm: 197,
                windows: 6,
                coveredFrom: '2026-12-04T06:00:00Z',
                coveredTo: '2026-12-17T10:30:00Z',
              },
              ours: {
                km: 1120,
                litres: 310,
                kmPerL: 3.61,
                providers: ['FLEETEDGE'],
              },
            },
          }}
          onClose={onClose}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('WB11F0362 · Odometer variance')).toBeInTheDocument();
    expect(screen.getByText('1,324 km')).toBeInTheDocument();
    expect(screen.getByText('1,112 km')).toBeInTheDocument();
    expect(screen.getAllByText('+197 km').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/4 Dec, 11:30 am/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close preview' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
