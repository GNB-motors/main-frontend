import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import OverspeedView from './OverspeedView.jsx';
import RouteHubService from '../../../services/RouteHubService';

vi.mock('../../../services/RouteHubService', () => ({
  default: {
    getVehicles: vi.fn(),
    getFleetOverspeed: vi.fn(),
    getOverspeedEvents: vi.fn(),
    getTrail: vi.fn(),
  },
}));
vi.mock('../routeHubMap', () => ({
  L: {},
  useLeafletMap: () => ({ containerRef: { current: null }, mapRef: { current: null } }),
  useLayerGroup: () => {},
}));

beforeEach(() => {
  vi.clearAllMocks();
  RouteHubService.getVehicles.mockResolvedValue([{ _id: 'v1', registrationNumber: 'WB25R9540' }]);
});

it('uses the event response ground speed without fetching a separate device-speed trail', async () => {
  RouteHubService.getOverspeedEvents.mockResolvedValue({
    registrationNumber: 'WB25R9540',
    from: '2026-11-09T00:00:00Z',
    to: '2026-11-09T01:00:00Z',
    events: [],
    speedSeries: [
      {
        startAt: '2026-11-09T00:00:00Z',
        endAt: '2026-11-09T00:04:00Z',
        speedKmh: 78,
        quality: 'GOOD',
      },
    ],
  });
  render(
    <OverspeedView
      params={new URLSearchParams('v=v1')}
      toast={vi.fn()}
      setBadge={vi.fn()}
      go={vi.fn()}
    />,
  );
  expect(await screen.findByRole('img', { name: 'Ground speed over time' })).toBeInTheDocument();
  expect(screen.getByLabelText('Ground speed').getAttribute('d')).not.toBe('');
  expect(RouteHubService.getTrail).not.toHaveBeenCalled();
});

it('shows unavailable ground speed when the response has no usable intervals', async () => {
  RouteHubService.getOverspeedEvents.mockResolvedValue({
    registrationNumber: 'WB25R9540',
    events: [],
    speedSeries: [],
  });
  render(
    <OverspeedView
      params={new URLSearchParams('v=v1')}
      toast={vi.fn()}
      setBadge={vi.fn()}
      go={vi.fn()}
    />,
  );
  expect(
    await screen.findByText('No usable ground-speed intervals for this vehicle in the window.'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'Ground speed over time' })).not.toBeInTheDocument();
  expect(RouteHubService.getTrail).not.toHaveBeenCalled();
});

describe('the fleet audit', () => {
  const show = (props = {}) =>
    render(
      <OverspeedView
        params={new URLSearchParams()}
        toast={vi.fn()}
        setBadge={vi.fn()}
        go={vi.fn()}
        fromDay="2026-12-19"
        toDay="2026-12-25"
        {...props}
      />,
    );
  const quiet = {
    eventCount: 0,
    longestDurationSec: 0,
    peakSpeedKmh: 0,
    distanceKm: 0,
    events: [],
  };

  it('never shows an all-clear after an error, and can be retried', async () => {
    RouteHubService.getFleetOverspeed.mockRejectedValueOnce(new Error('window is limited'));
    show();
    expect(await screen.findByText('Audit unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/No sustained overspeed/)).not.toBeInTheDocument();
    expect(screen.queryByText(/no events in window/)).not.toBeInTheDocument();
    expect(screen.getAllByText('The audit did not load')).toHaveLength(2);

    RouteHubService.getFleetOverspeed.mockResolvedValue({
      dataState: 'ok',
      totals: { eventCount: 155, vehiclesFlagged: 47, vehicleCount: 130, vehiclesWithData: 109 },
      vehicles: [{ ...quiet, vehicleId: 'v1', registrationNumber: 'WB25R9540', dataState: 'ok' }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('155')).toBeInTheDocument();
    expect(screen.queryByText('Audit unavailable')).not.toBeInTheDocument();
    expect(screen.getByText('109 of 130 sent GPS')).toBeInTheDocument();
  });

  it('does not call a fleet without GPS clean', async () => {
    RouteHubService.getFleetOverspeed.mockResolvedValue({
      dataState: 'no-pings',
      totals: { ...quiet, vehiclesFlagged: 0, vehicleCount: 1, vehiclesWithData: 0 },
      vehicles: [
        { ...quiet, vehicleId: 'v1', registrationNumber: 'WB25R9540', dataState: 'no-pings' },
      ],
    });
    show();
    expect(await screen.findByText('No GPS')).toBeInTheDocument();
    expect(screen.getByText('No GPS readings to check')).toBeInTheDocument();
    expect(screen.getByText('not measured')).toBeInTheDocument();
    expect(screen.queryByText(/No sustained overspeed/)).not.toBeInTheDocument();
  });

  it('asks for the whole 7-day period, and cuts a longer one to its last 7 days', async () => {
    RouteHubService.getFleetOverspeed.mockResolvedValue({ totals: {}, vehicles: [] });
    const { unmount } = show();
    await screen.findByText('Uses the selected period');
    expect(RouteHubService.getFleetOverspeed.mock.calls[0][0]).toMatchObject({
      from: '2026-12-18T18:30:00.000Z',
      to: '2026-12-25T18:29:59.999Z',
    });
    unmount();
    RouteHubService.getFleetOverspeed.mockClear();

    show({ fromDay: '2026-11-26' });
    expect(
      await screen.findByText('The speed audit covers up to 7 days: showing 19 Dec – 25 Dec.'),
    ).toBeInTheDocument();
    expect(RouteHubService.getFleetOverspeed.mock.calls[0][0]).toMatchObject({
      from: '2026-12-18T18:30:00.000Z',
      to: '2026-12-25T18:29:59.999Z',
    });
  });
});
