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
});
