import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({ share: null, file: null }));
vi.mock('../../../components/ui/ExportButton', () => ({
  default: (props) => {
    captured.file = props;
    return <button type="button">Export</button>;
  },
}));
vi.mock('../../../components/ui/ShareFileButton', () => ({
  default: (props) => {
    captured.share = props;
    return <button type="button">Share</button>;
  },
}));
vi.mock('../ReportsService.js', () => ({
  ReportsService: {
    getTrips: vi.fn(async () => ({
      data: [
        {
          autoTripId: 't1',
          vehicleNumber: 'UP64BT7779',
          from: 'Jayant',
          to: 'Wharfwall',
          leftAt: '2026-12-14T04:09:03.000Z',
          reachedAt: '2026-12-14T05:24:03.000Z',
          distanceKm: 19.96,
        },
        {
          autoTripId: 't2',
          vehicleNumber: 'UP64BT7785',
          from: 'Jayant',
          to: 'Siding',
          leftAt: '2026-12-13T04:11:04.000Z',
          reachedAt: null,
          distanceKm: 8,
        },
      ],
      total: 2,
      truncated: false,
    })),
    searchVehicles: vi.fn(async () => []),
  },
}));
vi.mock('../../../services/vehicleListService', () => ({ getVehicleList: vi.fn(async () => []) }));
vi.mock('../../../services/manufacturerService', () => ({
  getManufacturerCatalog: vi.fn(async () => []),
}));

const TripReport = (await import('./TripReport')).default;
const { ReportsService } = await import('../ReportsService.js');

describe('TripReport', () => {
  it('lists the trips, and shares and exports exactly the rows on screen', async () => {
    render(
      <MemoryRouter>
        <TripReport />
      </MemoryRouter>,
    );
    expect(await screen.findByText('UP64BT7779')).toBeInTheDocument();
    expect(screen.getAllByText('1 h 15 min').length).toBeGreaterThan(0);
    expect(captured.share.rows).toHaveLength(2);

    fireEvent.change(screen.getByPlaceholderText('Search vehicle, driver, place'), {
      target: { value: 'siding' },
    });
    await waitFor(() => expect(captured.share.rows).toHaveLength(1));
    expect(captured.share.rows[0]).toMatchObject({
      vehicleNumber: 'UP64BT7785',
      reachedAt: null,
      minutes: null,
    });
    expect(captured.file.rows).toEqual(captured.share.rows);
  });

  it('starts with the period and the truck of the Trips page, and leads back to it', async () => {
    ReportsService.getTrips.mockClear();
    const list = '/auto-trips?range=custom&from=2026-11-01&to=2026-11-07&vehicleId=v1';
    render(
      <MemoryRouter
        initialEntries={[
          `/reports?report=trips&from=2026-11-01&to=2026-11-07&vehicle=v1&vehicleLabel=WB01ZZ0001&returnTo=${encodeURIComponent(list)}`,
        ]}
      >
        <TripReport />
      </MemoryRouter>,
    );
    await waitFor(() => expect(ReportsService.getTrips).toHaveBeenCalled());
    const linked = JSON.stringify(ReportsService.getTrips.mock.calls[0][0]);
    expect(linked).toContain('2026-11-01');
    expect(linked).toContain('2026-11-07');
    expect(linked).toContain('v1');
    expect(screen.getByText('WB01ZZ0001')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to trips' })).toHaveAttribute('href', list);
  });
});
