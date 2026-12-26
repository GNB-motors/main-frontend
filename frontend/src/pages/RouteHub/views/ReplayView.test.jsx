import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ReplayView from './ReplayView';
import RouteHubService from '../../../services/RouteHubService';
import buildTrip from './replay/buildTrip';
import { LiveTrackingService } from '../../LiveTracking/LiveTrackingService';
import { fleetViewService } from '../../../services/fleetViewService';
vi.mock('../../../services/RouteHubService', () => ({
  default: {
    getVehicles: vi.fn(),
    getTrail: vi.fn(),
    getOverspeedEvents: vi.fn(),
    getDeviationEvents: vi.fn(),
    getTripAnchors: vi.fn(),
    getTripsForVehicle: vi.fn(),
  },
}));
vi.mock('../../LiveTracking/LiveTrackingService', () => ({
  LiveTrackingService: { getPositions: vi.fn() },
}));
vi.mock('../../../services/fleetViewService', () => ({
  fleetViewService: { getVehicleTrack: vi.fn() },
}));
vi.mock('../../../services/RoadService', () => ({
  default: { getRoadTrailIfEnabled: vi.fn().mockResolvedValue(null) },
}));
vi.mock('../routeHubMap', () => ({
  L: {},
  useLeafletMap: () => ({ containerRef: { current: null }, mapRef: { current: null } }),
}));
vi.mock('./replay/useReplayLayers', () => ({ default: () => {} }));
vi.mock('./replay/buildTrip', () => ({ default: vi.fn() }));
vi.mock('./replay/sampleAt', () => ({ default: () => null }));
vi.mock('./replay/ReplayPerspectiveBar', () => ({ default: () => null }));
vi.mock('./replay/ReplayHud', () => ({ default: () => null }));
vi.mock('./replay/ReplayPlayer', () => ({
  default: ({ trip }) => <div>{trip ? 'Replay ready' : 'Replay empty'}</div>,
}));
// ReplayStatsHead, TripLog and tripStats are deliberately NOT mocked: the
// figures and the words around them are what this screen is judged on.
const vehicles = [
  { _id: 'v1', registrationNumber: 'WB11T0662' },
  { _id: 'v2', registrationNumber: 'WB11S1962' },
];
const movingTrip = {
  durationMin: 95,
  startAt: new Date('2026-11-12T08:00:00Z'),
  km: 42,
  avg: 38,
  peak: 62,
  distanceSource: 'straight-line',
  events: [],
  path: [],
  pieces: [],
  fixes: [],
  roadLayers: [],
};
const toast = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  RouteHubService.getVehicles.mockResolvedValue(vehicles);
  RouteHubService.getTrail.mockResolvedValue({ points: [] });
  RouteHubService.getOverspeedEvents.mockResolvedValue({ events: [] });
  RouteHubService.getDeviationEvents.mockResolvedValue({ records: [] });
  RouteHubService.getTripAnchors.mockResolvedValue(null);
  RouteHubService.getTripsForVehicle.mockResolvedValue([]);
  buildTrip.mockReturnValue(movingTrip);
  LiveTrackingService.getPositions.mockResolvedValue([]);
  fleetViewService.getVehicleTrack.mockResolvedValue({ stops: [] });
});
const mount = () =>
  render(<ReplayView params={new URLSearchParams('v=WB11T0662')} toast={toast} />);
describe('Replay loading', () => {
  it('loads the edited dates and confirms only a successfully built replay', async () => {
    mount();
    await screen.findByText('Replay ready');
    RouteHubService.getTrail.mockClear();
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2026-11-02' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load replay' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Replay loaded · WB11T0662'));
    expect(RouteHubService.getTrail).toHaveBeenCalledWith(
      'WB11T0662',
      expect.objectContaining({
        from: new Date('2026-11-01T00:00:00+05:30').toISOString(),
        to: new Date('2026-11-02T23:59:59+05:30').toISOString(),
      }),
    );
  });
  it('says a replay could not be loaded, and loads it on Retry', async () => {
    mount();
    await screen.findByText('Replay ready');
    RouteHubService.getTrail.mockRejectedValueOnce(
      Object.assign(new Error('Request failed with status code 500'), { status: 500 }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Load replay' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This replay could not be loaded.');
    expect(alert).not.toHaveTextContent('status code 500');
    expect(screen.queryByText(/No position fix/)).not.toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Replay ready')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('rejects reversed dates and explains an empty trail', async () => {
    mount();
    await screen.findByText('Replay ready');
    RouteHubService.getTrail.mockClear();
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-11-07' } });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2026-11-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load replay' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose valid dates');
    expect(RouteHubService.getTrail).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-11-01' } });
    buildTrip.mockReturnValue(null);
    fireEvent.click(screen.getByRole('button', { name: 'Load replay' }));
    // Nothing failed: the truck simply sent nothing in these days.
    expect(await screen.findByText('No position fix in this range.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
  });
  it('says where the truck was last seen when the range has no fix', async () => {
    LiveTrackingService.getPositions.mockResolvedValue([
      { registrationNumber: 'WB11S1962', eventDateTime: '2026-12-25T10:00:00Z' },
      {
        registrationNumber: 'WB11T0662',
        eventDateTime: '2026-12-20T14:05:00Z',
        latitude: 23.50983,
        longitude: 87.51028,
      },
    ]);
    buildTrip.mockReturnValue(null);
    mount();
    expect(
      await screen.findByText('Last known position: 20 Dec, 7:35 pm, at 23.5098, 87.5103.'),
    ).toBeInTheDocument();
  });
  it('names the place where a truck was parked', async () => {
    const at = (time) => ({ ll: [25.5, 84.3], at: new Date(time), speed: 0 });
    buildTrip.mockReturnValue({
      ...movingTrip,
      km: 0.14,
      avg: 0,
      peak: 0,
      fixes: [at('2026-12-25T02:00:00Z'), at('2026-12-25T14:05:00Z')],
    });
    fleetViewService.getVehicleTrack.mockResolvedValue({
      stops: [{ durationMin: 700, place: { name: 'RIVERSIDE PLANT' } }],
    });
    mount();
    expect(
      await screen.findByText(
        'Parked at RIVERSIDE PLANT from 25 Dec, 7:30 am to 25 Dec, 7:35 pm: 2 fixes, all at the same spot.',
      ),
    ).toBeInTheDocument();
  });
  it('loads a new search selection while the replay tab remains mounted', async () => {
    const { rerender } = mount();
    await screen.findByText('Replay ready');
    rerender(<ReplayView params={new URLSearchParams('v=WB11S1962')} toast={toast} />);
    await waitFor(() =>
      expect(RouteHubService.getTrail).toHaveBeenCalledWith('WB11S1962', expect.any(Object)),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Load replay' })).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'WB11S1962' }));
    fireEvent.click(screen.getByRole('option', { name: 'WB11T0662' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'WB11T0662' })).toBeInTheDocument(),
    );
  });
  it('says there was no movement instead of a bare 0 km', async () => {
    // A real truck that reported its position for 12 h 52 m and never moved.
    buildTrip.mockReturnValue({
      ...movingTrip,
      km: 0,
      avg: 0,
      peak: 0,
      durationMin: 772,
      events: [
        {
          type: 'stop',
          t: 0,
          at: new Date('2026-11-12T08:00:00Z'),
          title: 'Halt · 12 h 52 m',
          sub: 'Stationary until 20:52',
        },
      ],
    });
    mount();
    await screen.findByText('Replay ready');

    // The measurement is real, but a bare "0 km" reads as a broken sensor.
    expect(screen.getAllByText(/No movement in this period/i).length).toBeGreaterThan(0);
    expect(screen.queryByText('0 km')).not.toBeInTheDocument();
    // The log keeps working: the halt is still there to click.
    expect(screen.getByText('Halt · 12 h 52 m')).toBeInTheDocument();
  });
  it('shows no banner when the ERP module is off for the company', async () => {
    RouteHubService.getTripsForVehicle.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 404'), { status: 404 }),
    );
    mount();
    await screen.findByText('Replay ready');
    await waitFor(() => expect(RouteHubService.getTripsForVehicle).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/ERP trip context unavailable/)).not.toBeInTheDocument();
  });
  it('keeps a failed ERP trip lookup labelled, with its own retry', async () => {
    RouteHubService.getTripsForVehicle.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 500'), { status: 500 }),
    );
    mount();
    expect(await screen.findByText('ERP trip context unavailable.')).toBeInTheDocument();
    expect(screen.queryByText(/Request failed with status code 500/)).not.toBeInTheDocument();
    RouteHubService.getTripsForVehicle.mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() =>
      expect(screen.queryByText('ERP trip context unavailable.')).not.toBeInTheDocument(),
    );
  });
});
