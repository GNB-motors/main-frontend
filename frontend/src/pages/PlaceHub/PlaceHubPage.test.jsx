import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PlaceHubPage from './PlaceHubPage.jsx';
import PlaceHubService from './PlaceHubService.js';
import PlaceIntelligenceService from './intelligence/PlaceIntelligenceService.js';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext';
import { getUserRole } from '../../utils/session.js';

vi.mock('./intelligence/PlaceIntelligenceService.js', () => ({
  default: {
    routesMap: vi.fn(),
    getLeg: vi.fn(),
    listDeliveryLegs: vi.fn(),
    getDeliveryLeg: vi.fn(),
    reviewDeliveryLeg: vi.fn(),
  },
}));
vi.mock('@react-google-maps/api', () => ({
  useLoadScript: () => ({ isLoaded: false, loadError: null }),
}));
vi.mock('../../utils/axiosConfig', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock('../../contexts/FeatureFlagsContext', () => ({ useFeatureFlags: vi.fn() }));
vi.mock('../../utils/session.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getUserRole: vi.fn(),
}));
vi.mock('../../components/ui/confirmContext', () => ({ useConfirm: () => async () => true }));
vi.mock('../../components/ui/PlaceLabel', () => ({ default: () => <span>Somewhere</span> }));
vi.mock('./PlaceHubService.js', () => {
  const svc = {
    loadWarehouses: vi.fn(),
    loadZones: vi.fn(),
    loadSites: vi.fn(),
    loadSite: vi.fn(),
    siteDetail: vi.fn(),
    loadSummary: vi.fn(),
    loadBreaks: vi.fn(),
    loadPoi: vi.fn(),
    loadTollPlazas: vi.fn(),
    tagStop: vi.fn(),
    loadHotspots: vi.fn(),
    loadDrainMap: vi.fn(),
    loadLiveIdling: vi.fn(),
    loadIdleHistory: vi.fn(),
    loadIdleSetting: vi.fn(),
    warehouseRoster: vi.fn(),
    createZone: vi.fn(),
    createWarehouse: vi.fn(),
  };
  return { default: svc, PlaceHubService: svc };
});

const ok = (rows) => Promise.resolve({ rows, error: null });

function seed() {
  PlaceIntelligenceService.listDeliveryLegs.mockResolvedValue({ rows: [], total: 0 });
  PlaceIntelligenceService.getDeliveryLeg.mockResolvedValue({
    _id: 'delivery1',
    fromName: 'Factory',
    toName: 'Customer',
    n: 2,
    samples: [],
  });
  PlaceIntelligenceService.routesMap.mockResolvedValue({
    legs: [
      {
        _id: 'leg1',
        fromSiteId: 'a',
        toSiteId: 'b',
        pairKey: 'a|b',
        traversals: 5,
        inPlant: false,
        path: { source: 'NONE' },
        stats: { minutes: { p50: 100 } },
      },
    ],
    sites: [
      { _id: 'a', name: 'Bokaro plant', lat: 23, lng: 86 },
      { _id: 'b', name: 'Town yard', lat: 24, lng: 87 },
    ],
    totals: { legs: 1, places: 2, runs: 5, inPlant: 0 },
    generatedAt: '2026-10-22T00:00:00Z',
  });
  PlaceIntelligenceService.getLeg.mockResolvedValue({
    _id: 'leg1',
    traversals: [],
    path: { source: 'NONE' },
  });

  PlaceHubService.loadWarehouses.mockReturnValue(
    ok([
      {
        _id: 'w1',
        name: 'Dankuni yard',
        lat: 22.68,
        lng: 88.29,
        geofenceRadiusM: 300,
        geofenceZoneId: 'zm',
        vehicleCount: 4,
      },
    ]),
  );
  PlaceHubService.loadZones.mockReturnValue(
    ok([
      { _id: 'zm', name: 'Warehouse: Dankuni yard', lat: 22.68, lng: 88.29, radiusMetres: 300 },
      {
        _id: 'z1',
        name: 'Tata gate 3',
        lat: 22.8,
        lng: 86.2,
        radiusMetres: 400,
        geofenceType: 'circular',
      },
    ]),
  );
  PlaceHubService.loadSites.mockReturnValue(
    ok([
      {
        _id: 's1',
        name: 'Maybe a dhaba',
        siteType: 'DHABA',
        status: 'PROPOSED',
        centroidLat: 23,
        centroidLng: 87,
        radiusM: 100,
      },
    ]),
  );
  PlaceHubService.loadHotspots.mockReturnValue(
    ok([
      {
        _id: 'h1',
        orgId: 'o',
        source: 'MANUAL',
        name: 'NH16 lay-by',
        centerLat: 21,
        centerLng: 86,
        incidentCount: 3,
      },
    ]),
  );
  PlaceHubService.loadDrainMap.mockReturnValue(ok({ buckets: [] }));
  PlaceHubService.loadLiveIdling.mockReturnValue(
    ok([
      {
        _id: 'e1',
        registrationNumber: 'WB11G0962',
        lat: 22.6,
        lng: 88.3,
        durationMin: 42,
        rupees: 210,
        legitimacy: 'excess',
        startAt: '2026-10-08T10:00:00Z',
      },
    ]),
  );
  PlaceHubService.loadIdleHistory.mockResolvedValue({ rows: [], error: null, truncated: false });
  PlaceHubService.loadIdleSetting.mockResolvedValue({
    idleThresholdMin: 20,
    idleThresholdSource: 'DEFAULT',
  });
  PlaceHubService.warehouseRoster.mockResolvedValue({ inside: [] });
  PlaceHubService.siteDetail.mockResolvedValue(null);
  PlaceHubService.loadSummary.mockReturnValue(
    ok({
      unproductive: { hours: 6, stops: 2, trucks: 1 },
      homes: 1,
      lastRunAt: '2026-10-09T02:00:00Z',
    }),
  );
  PlaceHubService.loadBreaks.mockReturnValue(
    ok([
      {
        _id: 'b1',
        orgSiteId: null,
        lat: 22.5,
        lng: 88.1,
        registrationNumber: 'WB11G0962',
        startAt: '2026-10-08T10:00:00Z',
        dwellMinutes: 180,
      },
      {
        _id: 'b2',
        orgSiteId: null,
        lat: 22.5,
        lng: 88.1,
        registrationNumber: 'WB11G0962',
        startAt: '2026-10-07T10:00:00Z',
        dwellMinutes: 180,
      },
    ]),
  );
  PlaceHubService.tagStop.mockResolvedValue({});
  PlaceHubService.loadTollPlazas.mockResolvedValue([]);
}

function renderPage(path = '/place-hub') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PlaceHubPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  seed();
  useFeatureFlags.mockReturnValue({ isEnabled: () => true, ready: true });
  getUserRole.mockReturnValue('OWNER');
});

describe('PlaceHubPage', () => {
  it('shows the complete city-first place label in the list and detail header', async () => {
    PlaceHubService.loadSites.mockReturnValue(
      ok([
        {
          _id: 's1',
          name: null,
          siteType: 'UNKNOWN',
          status: 'PROPOSED',
          centroidLat: 23,
          centroidLng: 87,
          radiusM: 100,
          locality: {
            label:
              'Unmarked, near Salbani Station Main Entrance and Goods Loading Yard, Salbani, West Bengal',
            city: 'Salbani',
            near: 'Salbani Station Main Entrance and Goods Loading Yard',
            nearM: 250,
          },
        },
      ]),
    );
    renderPage();
    const title = 'Salbani - Near Salbani Station Main Entrance and Goods Loading Yard (250 m)';
    await screen.findByText('Dankuni yard');
    fireEvent.click(screen.getByRole('tab', { name: /To review/ }));
    fireEvent.click(await screen.findByText(title));
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    expect(screen.getAllByText(title)).toHaveLength(2);
  });
  it('toggles used tolls and its legend independently of all tolls', async () => {
    renderPage('/place-hub');
    await screen.findByText('Dankuni yard');
    const used = screen.getByRole('button', { name: 'Used tolls' });
    const all = screen.getByRole('button', { name: 'All tolls' });
    expect(used).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('Toll plaza used')).not.toBeInTheDocument();
    fireEvent.click(used);
    expect(used).toHaveAttribute('aria-pressed', 'true');
    expect(all).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Toll plaza used')).toBeInTheDocument();
    fireEvent.click(used);
    expect(screen.queryByText('Toll plaza used')).not.toBeInTheDocument();
    fireEvent.click(all);
    expect(screen.getByText('Toll plaza used')).toBeInTheDocument();
    expect(screen.getByText('Other toll plaza')).toBeInTheDocument();
    fireEvent.click(all);
    expect(screen.queryByText('Other toll plaza')).not.toBeInTheDocument();
  });

  it('always loads the toll plazas the fleet used; every other plaza waits for the toggle', async () => {
    renderPage();
    const toggle = await screen.findByRole('button', { name: /all tolls/i });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(PlaceHubService.loadTollPlazas).toHaveBeenCalledWith(
      { scope: 'visited' },
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(PlaceHubService.loadTollPlazas).not.toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'all' }),
      expect.anything(),
    );
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('lists every place once — the warehouse mirror zone is folded away', async () => {
    renderPage();
    const list = await screen.findByRole('list');
    expect(within(list).getByText('Dankuni yard')).toBeInTheDocument();
    expect(within(list).getByText('Tata gate 3')).toBeInTheDocument();
    expect(within(list).queryByText('Warehouse: Dankuni yard')).not.toBeInTheDocument();
    // Suggestions wait under "To review" instead of crowding "All places".
    expect(within(list).queryByText('Maybe a dhaba')).not.toBeInTheDocument();
    expect(within(list).getAllByRole('button')).toHaveLength(2);
  });

  it('opens the detail in its own column, not over the map', async () => {
    const { container } = renderPage();
    const body = container.querySelector('.ph-body');
    expect(body).not.toHaveClass('has-panel');
    fireEvent.click(await screen.findByText('Tata gate 3'));
    expect(body).toHaveClass('has-panel');
    expect(container.querySelector('.ph-mapwrap .ph-panel')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(body).not.toHaveClass('has-panel');
  });

  it('opens a place in the drawer', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('Tata gate 3'));
    const drawer = screen.getByRole('complementary', { name: 'Tata gate 3' });
    expect(within(drawer).getByRole('button', { name: /Edit/ })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: /Delete/ })).toBeInTheDocument();
  });

  it('asks about a proposed place instead of offering edit', async () => {
    renderPage();
    await screen.findByText('Dankuni yard');
    fireEvent.click(screen.getByRole('tab', { name: /To review/ }));
    fireEvent.click(await screen.findByText('Maybe a dhaba'));
    const drawer = screen.getByRole('complementary', { name: 'Maybe a dhaba' });
    expect(within(drawer).getByText('What is this place?')).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: /Not a real place/ })).toBeInTheDocument();
    expect(within(drawer).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
  });

  it('opens the place a link names, under the list it belongs to', async () => {
    renderPage('/place-hub?place=site%3As1');
    expect(await screen.findByRole('complementary', { name: 'Maybe a dhaba' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /To review/ })).toHaveAttribute('aria-selected', 'true');
    expect(PlaceHubService.loadSite).not.toHaveBeenCalled();
  });

  it('fetches a linked suggestion that is not among those loaded', async () => {
    PlaceHubService.loadSite.mockResolvedValue({
      _id: 's9',
      siteType: 'UNKNOWN',
      status: 'PROPOSED',
      centroidLat: 22.6,
      centroidLng: 88.2,
      radiusM: 100,
    });
    renderPage('/place-hub?place=site%3As9');
    expect(await screen.findByRole('complementary', { name: 'Unnamed stop' })).toBeInTheDocument();
    expect(PlaceHubService.loadSite).toHaveBeenCalledWith('s9');
  });

  it('adds a zone only once it has a name and a pin', async () => {
    renderPage();
    await screen.findByText('Dankuni yard');
    fireEvent.click(screen.getByRole('button', { name: /Add place/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Geofence zone/ }));
    expect(screen.getByRole('heading', { name: 'Add geofence zone' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
    expect(await screen.findByText('Give the place a name')).toBeInTheDocument();
    expect(screen.getByText('Click the map or search to drop a pin')).toBeInTheDocument();
    expect(PlaceHubService.createZone).not.toHaveBeenCalled();
  });

  it('opens the hotspot linked from the alert inbox', async () => {
    renderPage('/place-hub?tab=fuel&hotspot=h1');
    expect(await screen.findByRole('complementary', { name: 'NH16 lay-by' })).toBeInTheDocument();
  });

  it('shows live idling and fuel hotspots on their tabs', async () => {
    renderPage('/place-hub?tab=idling');
    expect(await screen.findByText('WB11G0962')).toBeInTheDocument();
    expect(screen.getByText('Excess')).toBeInTheDocument();
    // the threshold the list is counting by comes from Settings, not the page
    expect(screen.getByText('20 min')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change' })).toHaveAttribute(
      'href',
      '/settings?section=idling',
    );

    fireEvent.click(screen.getByRole('button', { name: /Fuel risk/ }));
    expect(await screen.findByText('NH16 lay-by')).toBeInTheDocument();
  });

  it('answers unexplained stops from the stops tab, all at once', async () => {
    renderPage('/place-hub?tab=stops');
    // The tab renders before the summary that adds its hours arrives; wait for
    // the hours rather than racing the load (failed on the slower CI runner).
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: /^Stops/ })).toHaveTextContent('6 h'),
    );
    fireEvent.click(await screen.findByText(/2 stops/));
    const drawer = screen.getByRole('complementary', { name: 'Unexplained stops' });
    fireEvent.click(within(drawer).getByRole('button', { name: /All 2 were rest/ }));
    await vi.waitFor(() => expect(PlaceHubService.tagStop).toHaveBeenCalledTimes(2));
    expect(PlaceHubService.tagStop).toHaveBeenCalledWith('b1', 'REST');
    expect(PlaceHubService.loadBreaks).toHaveBeenCalledTimes(2);
  });

  it('shows Place Intelligence’s table views as tabs', async () => {
    renderPage();
    await screen.findByText('Dankuni yard');
    for (const name of ['Routes', 'Facilities', 'Joined places']) {
      expect(screen.getByRole('button', { name: new RegExp(name) })).toBeInTheDocument();
    }
    // Driver homes is gated on the summary's homes count, which loads async.
    expect(await screen.findByRole('button', { name: /Driver homes/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Shadow report/ })).not.toBeInTheDocument();
  });

  it('opens routes on the same map and resolves a leg deep link', async () => {
    const { container } = renderPage('/place-hub?tab=routes&leg=leg1');
    const drawer = await screen.findByRole('complementary', { name: 'Route leg details' });
    expect(within(drawer).getByText('Bokaro plant')).toBeInTheDocument();
    const map = container.querySelector('.ph-mapwrap');
    expect(container.querySelector('.ph-body')).not.toHaveAttribute('hidden');
    fireEvent.click(screen.getByRole('button', { name: /^Places/ }));
    expect(container.querySelector('.ph-mapwrap')).toBe(map);
    fireEvent.click(screen.getByRole('button', { name: /^Routes/ }));
    expect(container.querySelector('.ph-mapwrap')).toBe(map);
    expect(PlaceIntelligenceService.routesMap).toHaveBeenCalledTimes(1);
  });

  it('counts leg passes and places for the visible routes, including search and in-plant filters', async () => {
    const legs = Array.from({ length: 12 }, (_, i) => ({
      _id: `leg${i + 1}`,
      fromSiteId: 'a',
      toSiteId: `b${i + 1}`,
      traversals: i + 1,
      inPlant: false,
      path: { source: 'NONE' },
      stats: { minutes: { p50: 100 } },
    }));
    PlaceIntelligenceService.routesMap.mockResolvedValue({
      legs: [
        ...legs,
        { ...legs[0], _id: 'plant', toSiteId: 'gate', traversals: 1000, inPlant: true },
      ],
      sites: [
        { _id: 'a', name: 'Bokaro plant', lat: 23, lng: 86 },
        ...legs.map((leg, i) => ({
          _id: leg.toSiteId,
          name: `Town ${i + 1}`,
          lat: 24,
          lng: 87,
        })),
        { _id: 'gate', name: 'Plant gate', lat: 23, lng: 86 },
      ],
      totals: { legs: 13, places: 14, runs: 1078, inPlant: 1 },
      total: 600,
      truncated: true,
    });
    const { container } = renderPage('/place-hub?tab=routes&routeView=movements');
    await screen.findByRole('button', { name: /Bokaro plant.*Town 12/ });
    const values = () =>
      [...container.querySelectorAll('.ph-route-kpis .ph-kpi-value')].map((el) => el.textContent);

    expect(values()).toEqual(['12', '78', '13', '96%']);
    expect(screen.getByText(/one trip can include several leg passes/)).toBeInTheDocument();
    expect(screen.getByText(/Showing the 13 busiest of 600 legs/)).toHaveTextContent(
      'Totals cover only matching legs in this subset.',
    );

    const search = screen.getByRole('textbox', { name: 'Search route places' });
    fireEvent.change(search, { target: { value: 'Town 12' } });
    expect(values()).toEqual(['1', '12', '2', '100%']);

    fireEvent.change(search, { target: { value: 'No such town' } });
    expect(values()).toEqual(['0', '0', '0', '—']);

    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'In-plant (1)' }));
    expect(values()).toEqual(['1', '1000', '2', '100%']);
    fireEvent.click(screen.getByRole('button', { name: 'All', exact: true }));
    expect(values()).toEqual(['12', '78', '13', '96%']);

    fireEvent.click(screen.getByRole('button', { name: /Bokaro plant.*Town 12/ }));
    const drawer = await screen.findByRole('complementary', { name: 'Route leg details' });
    expect(within(drawer).getByText('Leg passes')).toBeInTheDocument();
    expect(within(drawer).getByRole('heading', { name: 'Recent leg passes' })).toBeInTheDocument();
  });

  it('keeps route place links in spider mode and Escape closes a leg', async () => {
    renderPage('/place-hub?tab=routes&place=site:a&leg=leg1');
    await screen.findByRole('complementary', { name: 'Route leg details' });
    expect(
      screen.getByRole('button', { name: /Showing legs from Bokaro plant/ }),
    ).toBeInTheDocument();
    expect(PlaceHubService.loadSite).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('complementary', { name: 'Route leg details' }),
    ).not.toBeInTheDocument();
  });

  it('reports routes errors and retries the map request', async () => {
    PlaceIntelligenceService.routesMap.mockRejectedValueOnce(new Error('Routes unavailable'));
    renderPage('/place-hub?tab=routes&routeView=movements');
    expect(await screen.findByRole('alert')).toHaveTextContent('Routes unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Bokaro plant')).toBeInTheDocument();
  });

  it('only exposes the delivery tab with its existing feature flag', async () => {
    useFeatureFlags.mockReturnValue({ isEnabled: (flag) => flag !== 'routesV2', ready: true });
    renderPage('/place-hub?tab=routes&routeView=movements');
    await screen.findByText('Bokaro plant');
    expect(screen.queryByRole('button', { name: /^Deliveries/ })).not.toBeInTheDocument();
  });

  it('defaults Routes to deliveries without requesting the movement map', async () => {
    renderPage('/place-hub?tab=routes');
    expect(
      await screen.findByRole('complementary', { name: 'Delivery route list' }),
    ).toBeInTheDocument();
    expect(PlaceIntelligenceService.listDeliveryLegs).toHaveBeenCalledWith(
      expect.objectContaining({ includeMap: true }),
      expect.anything(),
    );
    expect(PlaceIntelligenceService.routesMap).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^Deliveries$/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All movements' }));
    expect(await screen.findByText('Bokaro plant')).toBeInTheDocument();
  });

  it('migrates old delivery links without reading their IDs as movement legs', async () => {
    renderPage('/place-hub?tab=deliveries&leg=delivery1');
    expect(
      await screen.findByRole('complementary', { name: 'Selected delivery route' }),
    ).toBeInTheDocument();
    expect(PlaceIntelligenceService.getDeliveryLeg).toHaveBeenCalledWith(
      'delivery1',
      expect.anything(),
    );
    expect(PlaceIntelligenceService.getLeg).not.toHaveBeenCalled();
    expect(PlaceIntelligenceService.routesMap).not.toHaveBeenCalled();
  });

  it('keeps manager-only views and editing away from other roles', async () => {
    getUserRole.mockReturnValue('DRIVER');
    renderPage('/place-hub?tab=idling');
    expect(await screen.findByText('Dankuni yard')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Idling/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add place/ })).not.toBeInTheDocument();
    expect(PlaceHubService.loadSites).not.toHaveBeenCalled();
    expect(PlaceHubService.loadLiveIdling).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Routes/ })).not.toBeInTheDocument();
  });

  // Idling and fuel layers that failed used to look like "nothing here".
  it('says when an idling or fuel layer failed to load', async () => {
    PlaceHubService.loadLiveIdling.mockReturnValue(
      Promise.resolve({ rows: [], error: new Error('timeout') }),
    );
    PlaceHubService.loadDrainMap.mockReturnValue(
      Promise.resolve({ rows: null, error: new Error('timeout') }),
    );
    renderPage('/place-hub?tab=idling');
    expect(
      await screen.findByText(/Some idling data could not load \(live idling\)/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fuel risk/ }));
    expect(
      await screen.findByText(/Some fuel data could not load \(drain map\)/),
    ).toBeInTheDocument();
  });

  // A refresh in flight when the user left used to land on an unmounted page.
  it('cancels a live-idling refresh still in flight on unmount', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const view = renderPage('/place-hub?tab=idling');
      expect(await screen.findByText('WB11G0962')).toBeInTheDocument();
      let signal;
      PlaceHubService.loadLiveIdling.mockImplementation((opts = {}) => {
        signal = opts.signal;
        return new Promise(() => {});
      });
      await act(() => vi.advanceTimersByTimeAsync(60_000));
      expect(signal?.aborted).toBe(false);
      view.unmount();
      expect(signal.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
