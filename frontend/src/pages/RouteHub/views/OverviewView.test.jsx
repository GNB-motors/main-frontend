import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import RouteHubService from '../../../services/RouteHubService';
import { encodePolyline6 } from '../../../lib/polyline6';
import OverviewView from './OverviewView.jsx';

vi.mock('../../../services/RouteHubService', () => ({
  default: {
    getDeviationEvents: vi.fn(),
    getFleetOverspeed: vi.fn(),
    getAutoTripRunningCost: vi.fn(),
    getUtilization: vi.fn(),
    getVehicles: vi.fn(),
  },
}));
const map = vi.hoisted(() => ({ options: null }));
vi.mock('../routeHubMap', () => ({
  L: {},
  useLeafletMap: (options) => {
    map.options = options;
    return { containerRef: { current: null }, mapRef: { current: null } };
  },
  useLayerGroup: () => {},
}));

const segment = encodePolyline6([
  { lat: 22.5, lng: 88.3 },
  { lat: 22.9, lng: 88 },
]);
const lane = (id, extra) => ({
  routeId: id,
  origin: 'Plant A',
  destination: `Site ${id}`,
  distanceKm: 120,
  tripCount: 4,
  runningCostInr: 9000,
  costPerKmInr: 35,
  ...extra,
});

function ready() {
  RouteHubService.getDeviationEvents.mockResolvedValue({ records: [], summary: { open: 0 } });
  RouteHubService.getFleetOverspeed.mockResolvedValue({ totals: { eventCount: 0 }, vehicles: [] });
  RouteHubService.getAutoTripRunningCost.mockResolvedValue({
    totals: { tripCount: 8, economicsTripCount: 6, runningCostInr: 18000, costPerKmInr: 35 },
    routes: [
      lane('r1', { costBand: 'LOW', path: { source: 'DRIVEN', segments: [segment], km: 110 } }),
      lane('r2', { costBand: null, path: null }),
    ],
  });
  RouteHubService.getUtilization.mockResolvedValue({ fleet: { totalKm: 512 }, vehicles: [] });
  RouteHubService.getVehicles.mockResolvedValue([{ _id: 'v1', registrationNumber: 'WB01ZZ0001' }]);
}

const setBadge = vi.fn();
const show = async () => {
  const view = render(<OverviewView go={vi.fn()} toast={vi.fn()} setBadge={setBadge} />);
  await waitFor(() => expect(view.container.querySelector('.kpis .skel')).toBeNull());
  return view;
};
const tile = (view, label) =>
  within(view.container.querySelector('.kpis')).getByText(label).closest('.kpi');

beforeEach(() => {
  vi.clearAllMocks();
  ready();
});

describe('Route Hub overview', () => {
  it('promises only the roads it can draw, and names the colours by cost', async () => {
    await show();
    expect(screen.getByText(/1 of 2 are drawn/)).toBeInTheDocument();
    expect(screen.getByText('Below your average')).toBeInTheDocument();
    expect(screen.queryByText(/margin/i)).not.toBeInTheDocument();
  });

  it('says why no route is drawn when the API sends no road', async () => {
    RouteHubService.getAutoTripRunningCost.mockResolvedValue({
      totals: { tripCount: 4 },
      routes: [lane('r1')],
    });
    await show();
    expect(screen.getByText(/No road is known for these routes yet/)).toBeInTheDocument();
  });

  it('lets the wheel zoom the map', async () => {
    await show();
    expect(map.options?.scrollWheelZoom).not.toBe(false);
  });

  it('follows the chosen range in its text, once the numbers of that range are there', async () => {
    await show();
    expect(screen.getByText(/Your fleet in the last 24 hours/)).toBeInTheDocument();

    let answer;
    RouteHubService.getUtilization.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    expect(screen.getByText(/Your fleet in the last 24 hours/)).toBeInTheDocument();

    answer({ fleet: { totalKm: 3600 }, vehicles: [] });
    expect(await screen.findByText(/Your fleet in the last 7 days/)).toBeInTheDocument();
    expect(screen.getByText('3,600')).toBeInTheDocument();
    expect(screen.getByText(/Km of the last 7 days/)).toBeInTheDocument();
  });

  it('shows a real zero as zero', async () => {
    const view = await show();
    expect(tile(view, 'Open deviations')).toHaveTextContent('0');
    expect(tile(view, 'Sustained overspeed')).toHaveTextContent('0');
    expect(setBadge).toHaveBeenCalledWith('deviation', 0);
  });

  it('never shows a failed read as zero', async () => {
    RouteHubService.getDeviationEvents.mockRejectedValue(new Error('down'));
    RouteHubService.getFleetOverspeed.mockRejectedValue(new Error('down'));
    RouteHubService.getAutoTripRunningCost.mockRejectedValue(new Error('down'));
    const view = await show();

    for (const label of ['Open deviations', 'Sustained overspeed', 'Detected trips']) {
      expect(tile(view, label)).toHaveTextContent('—');
      expect(tile(view, label)).toHaveTextContent('Could not be loaded');
      expect(tile(view, label)).not.toHaveTextContent('0');
    }
    expect(setBadge).toHaveBeenCalledWith('deviation', null);
    expect(setBadge).toHaveBeenCalledWith('overspeed', null);
    expect(screen.getByText('Overspeed could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('Running cost could not be loaded')).toBeInTheDocument();
    expect(screen.getByText(/Your routes could not be loaded/)).toBeInTheDocument();
    expect(screen.queryByText(/0 routes/)).not.toBeInTheDocument();
  });
});
