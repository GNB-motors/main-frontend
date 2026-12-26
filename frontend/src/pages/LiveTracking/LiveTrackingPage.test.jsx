import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, useNavigate, useLocation } from 'react-router-dom';

const { seen, pending } = vi.hoisted(() => ({
  seen: { signals: {}, map: null },
  pending: () => new Promise(() => {}),
}));

vi.mock('@react-google-maps/api', () => ({
  useLoadScript: () => ({ isLoaded: Boolean(seen.mapsLoaded), loadError: null }),
  GoogleMap: () => null,
  MarkerF: () => null,
  PolylineF: () => null,
}));
vi.mock('../../utils/axiosConfig', () => ({
  default: { get: vi.fn(pending), post: vi.fn(pending) },
}));
vi.mock('../../utils/session', async (original) => ({
  ...(await original()),
  getUserRole: () => 'OWNER',
}));
vi.mock('../../hooks/useLivePositions', () => ({
  useLivePositions: () => ({ positions: seen.positions || [], isLoading: false, refresh: vi.fn() }),
}));
vi.mock('../../hooks/useLiveAlerts.js', () => ({
  useLiveAlerts: () => ({ alerts: seen.alerts || [], isLoading: false, refresh: vi.fn() }),
}));
vi.mock('../../hooks/useShareLink', () => ({
  useShareLink: () => ({ createAndCopy: vi.fn(), creating: false }),
}));
vi.mock('../../hooks/usePageLayout', () => ({ useFullPageLayout: () => {} }));
vi.mock('../../services/vehicleListService', () => ({
  getVehicleList: vi.fn(({ signal } = {}) => {
    seen.signals.vehicles = signal;
    return pending();
  }),
}));
vi.mock('../../services/DriverVehicleAssignmentService', () => ({
  default: {
    getAllActiveAssignments: vi.fn(({ signal } = {}) => {
      seen.signals.assignments = signal;
      return pending();
    }),
  },
}));

vi.mock('../../services/fleetViewService', async (original) => {
  const actual = await original();
  return {
    ...actual,
    fleetViewService: {
      ...actual.fleetViewService,
      getVehicleTrack: vi.fn().mockResolvedValue({
        points: [{ t: '2026-11-03T01:00:00Z', lat: 22, lng: 88 }],
        stops: [
          {
            startAt: '2026-11-03T01:00:00Z',
            endAt: '2026-11-03T02:00:00Z',
            durationMin: 60,
            place: { name: 'Vehicle plant', lat: 22, lng: 88 },
          },
        ],
        landmarks: [],
        segments: [
          { fromT: '2026-11-03T00:00:00Z', toT: '2026-11-03T03:00:00Z', kind: 'LADEN', km: 40 },
        ],
      }),
      getVehicleTolls: vi.fn().mockResolvedValue({ status: 'READY', passes: [] }),
      getTripsHistory: vi.fn().mockResolvedValue({
        items: [
          {
            kind: 'VISIT',
            registrationNumber: 'TEST01',
            arrivedAt: '2026-09-01T00:00:00Z',
            departedAt: '2026-09-01T01:00:00Z',
            place: { id: 'old-yard', name: 'Historical yard', lat: 24, lng: 85 },
            trip: { to: '/trips/historical-trip' },
          },
        ],
        total: 1,
      }),
    },
  };
});

vi.mock('./LiveMapCanvas.jsx', () => ({
  default: (props) => {
    seen.map = props;
    return null;
  },
}));
vi.mock('./useTrackRoutes.js', () => ({
  default: (options) => {
    seen.routeOptions = options;
    return {
      legs: [
        {
          _id: 'route-a',
          title: 'Plant → Depot',
          fromSiteId: 'a',
          toSiteId: 'b',
          traversals: 4,
          path: { source: 'NONE' },
        },
      ],
      lines: [],
      sites: new Map([
        ['a', { name: 'Plant', lat: 22, lng: 88 }],
        ['b', { name: 'Depot', lat: 23, lng: 87 }],
      ]),
      isLoading: false,
      error: null,
      reload: vi.fn(),
    };
  },
}));
vi.mock('./useTrackReviewQueue.js', () => ({
  default: () => ({
    items: [{ _id: 'cached-review', centroidLat: 22.5, centroidLng: 88.3 }],
    count: 137,
    reload: vi.fn(),
  }),
}));
vi.mock('../../hooks/useLiveIdling.js', () => ({
  useLiveIdling: () => ({
    idling: [{ registrationNumber: 'TEST01', lat: 22.5, lng: 88.3 }],
    error: null,
  }),
}));
import { writeLayerSelection } from './trackLegendPrefs';
import { defaultLayerSelection } from './trackLegendModel';
vi.mock('../../contexts/FeatureFlagsContext', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));
vi.mock('../../services/erpSiteService.js', () => ({ ErpSiteService: { declare: vi.fn() } }));
vi.mock('../../services/AutoTripService', () => ({
  default: {
    list: vi.fn().mockResolvedValue({
      items: [
        {
          _id: 'historical-trip',
          pickup: { name: 'Old plant', departedAt: '2026-09-01T00:00:00Z', lat: 22, lng: 88 },
          drop: { name: 'Historical yard', arrivedAt: '2026-09-02T00:00:00Z', lat: 24, lng: 85 },
        },
      ],
      total: 1,
    }),
  },
}));
vi.mock('../PlaceHub/PlaceHubService', () => ({
  default: {
    createZone: vi.fn(),
    updateZone: vi.fn(),
    siteDetail: vi.fn().mockResolvedValue({
      _id: 'review-1',
      name: 'Place to confirm',
      status: 'PROPOSED',
      centroidLat: 22.5,
      centroidLng: 88.3,
    }),
  },
}));
vi.mock('./TrackPlacesService', () => ({
  default: {
    load: vi.fn().mockResolvedValue({
      warehouses: [],
      zones: [],
      sites: [
        {
          _id: 'saved',
          name: 'Saved yard',
          status: 'CONFIRMED',
          siteType: 'PLANT',
          centroidLat: 22.5,
          centroidLng: 88.3,
          radiusM: 100,
        },
      ],
      failed: [],
    }),
  },
}));
import { ErpSiteService } from '../../services/erpSiteService.js';
import PlaceHubService from '../PlaceHub/PlaceHubService';
import LiveTrackingPage from './LiveTrackingPage';
import { fleetViewService } from '../../services/fleetViewService';
import apiClient from '../../utils/axiosConfig';
import AutoTripService from '../../services/AutoTripService';

describe('LiveTrackingPage master data', () => {
  it('opens the clicked truck’s alert details from the same feed as its badge count', async () => {
    const now = new Date().toISOString();
    seen.positions = [
      { registrationNumber: 'WB11M2562', latitude: 22, longitude: 88, eventDateTime: now },
    ];
    seen.alerts = [
      {
        id: 'truck-alert',
        vehicleNumber: 'WB11M2562',
        type: 'FLEETEDGE_ALERT_FUEL_DRAIN',
        message: 'Fuel fell by 35 L while parked.',
        at: now,
        severity: 'WARNING',
      },
      { id: 'other-alert', vehicleNumber: 'OTHER01', message: 'Another truck alert.', at: now },
      {
        id: 'ack-alert',
        vehicleNumber: 'WB11M2562',
        message: 'Already reviewed.',
        at: now,
        acknowledged: true,
      },
    ];
    const view = render(
      <MemoryRouter initialEntries={['/live-tracking']}>
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    try {
      fireEvent.click(
        await screen.findByRole('button', { name: 'View 1 unacknowledged alert for WB11M2562' }),
      );
      expect(
        await screen.findByRole('dialog', { name: 'Alerts for WB11M2562' }),
      ).toBeInTheDocument();
      expect(screen.getByText('Fuel fell by 35 L while parked.')).toBeInTheDocument();
      expect(
        screen.queryByText('The live feed did not include details for this alert.'),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Another truck alert.')).not.toBeInTheDocument();
      expect(screen.queryByText('Already reviewed.')).not.toBeInTheDocument();
      expect(seen.map.selectedId).toBeNull();
    } finally {
      view.unmount();
      seen.positions = null;
      seen.alerts = null;
    }
  });
  it('enables 3D follow for a selected vehicle and resets it when returning to the fleet', async () => {
    seen.mapsLoaded = true;
    seen.positions = [
      {
        registrationNumber: 'TEST01',
        latitude: 22,
        longitude: 88,
        eventDateTime: new Date().toISOString(),
      },
    ];
    const view = render(
      <MemoryRouter initialEntries={['/live-tracking']}>
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    try {
      expect(screen.queryByRole('button', { name: '3D follow' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Traffic' })).not.toBeInTheDocument();
      act(() => seen.map.setSelectedId('live-TEST01'));
      await waitFor(() => expect(screen.getByRole('button', { name: '3D follow' })).toBeEnabled());
      fireEvent.click(screen.getByRole('button', { name: '3D follow' }));
      expect(seen.map.followCameraEnabled).toBe(true);
      expect(screen.getByRole('button', { name: '3D follow' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.queryByText('Selected vehicle')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Clear vehicle' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Back to fleet' }));
      expect(seen.map.selectedId).toBeNull();
      expect(seen.map.followCameraEnabled).toBe(false);
      expect(screen.queryByRole('button', { name: '3D follow' })).not.toBeInTheDocument();
    } finally {
      view.unmount();
      seen.mapsLoaded = false;
      seen.positions = null;
    }
  });
  it('says a drive could not be loaded, and never that nothing was recorded', async () => {
    const { fleetViewService } = await import('../../services/fleetViewService');
    fleetViewService.getVehicleTrack.mockRejectedValueOnce(
      Object.assign(new Error('Network Error'), { status: 500 }),
    );
    const view = render(
      <MemoryRouter
        initialEntries={[
          '/live-tracking?v=TEST01&from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z',
        ]}
      >
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Couldn't load this drive")).toBeInTheDocument();
    expect(screen.queryByText(/Nothing was recorded/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Vehicle plant')).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load this drive")).not.toBeInTheDocument();
    view.unmount();
  });
  it('keeps a replay vehicle across Places, Routes, history and return to replay', async () => {
    function History() {
      const navigate = useNavigate();
      const location = useLocation();
      return (
        <>
          <button onClick={() => navigate(-1)}>Browser back</button>
          <output data-testid="url">{location.search}</output>
        </>
      );
    }
    const view = render(
      <MemoryRouter
        initialEntries={[
          '/live-tracking?v=TEST01&from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z&at=2026-11-03T01:00:00Z',
        ]}
      >
        <History />
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Places & routes' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Places & routes' }));
    await screen.findByRole('heading', { name: 'Places on this journey' });
    expect(screen.getAllByRole('button', { name: 'Change journey date range' })).toHaveLength(1);
    expect(
      screen
        .getByRole('button', { name: 'Change journey date range' })
        .closest('.track-replay-console'),
    ).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Change the date range' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Vehicle plant/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Fleet' })).not.toBeInTheDocument();
    expect(seen.map.mapVehicles).toEqual([]);
    expect(seen.map.reviewItems).toEqual([]);
    expect(screen.getByTestId('url')).toHaveTextContent('v=TEST01');
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    expect(screen.getByRole('heading', { name: 'Recorded routes' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Delivery routes' })).not.toBeInTheDocument();
    expect(seen.routeOptions.enabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Live tracking' }));
    expect(screen.getByRole('heading', { name: 'Track mode' })).toBeInTheDocument();
    expect(screen.getByTestId('url')).toHaveTextContent('at=2026-11-03T06');
    fireEvent.click(screen.getByRole('button', { name: 'Browser back' }));
    expect(screen.getByRole('tab', { name: 'Routes' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Recorded routes' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fleet' }));
    expect(screen.getByRole('heading', { name: 'Delivery routes' })).toBeInTheDocument();
    expect(screen.getByTestId('url')).not.toHaveTextContent('v=TEST01');
    view.unmount();
  });

  it('retains a live vehicle selection after switching views and restoring the URL', async () => {
    seen.positions = [
      {
        registrationNumber: 'TEST01',
        latitude: 22,
        longitude: 88,
        eventDateTime: new Date().toISOString(),
        vehicle: { vehicleId: 'vehicle-1' },
      },
    ];
    const view = render(
      <MemoryRouter initialEntries={['/live-tracking?vehicle=TEST01']}>
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(seen.map.selectedId).toBe('live-TEST01'));
    fireEvent.click(screen.getByRole('button', { name: 'Places & routes' }));
    await screen.findByRole('heading', { name: 'Visited places' });
    expect(await screen.findByRole('link', { name: /Historical yard/ })).toHaveAttribute(
      'href',
      '/auto-trips/historical-trip',
    );
    expect(screen.getAllByText('Full recorded history').length).toBeGreaterThan(0);
    expect(seen.map.track).toBeNull();
    await waitFor(() =>
      expect(seen.map.places).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: 'Historical yard' })]),
      ),
    );
    expect(seen.map.mapVehicles).toHaveLength(1);
    expect(seen.map.mapVehicles[0].plate).toBe('TEST01');
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    expect(
      await screen.findByRole('link', { name: /Old plant → Historical yard/ }),
    ).toHaveAttribute('href', '/auto-trips/historical-trip');
    expect(AutoTripService.list.mock.lastCall[0]).toEqual({
      vehicleId: 'vehicle-1',
      page: 1,
      limit: 200,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Live tracking' }));
    expect(seen.map.selectedId).toBe('live-TEST01');
    expect(screen.getByRole('button', { name: 'Back to fleet' })).toBeInTheDocument();
    view.unmount();
    seen.positions = null;
  });

  it('restores a scoped Places and Routes direct link without entering replay', async () => {
    const view = render(
      <MemoryRouter
        initialEntries={[
          '/live-tracking?vehicle=TEST01&view=places&placesTab=routes&from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z',
        ]}
      >
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { name: 'Recorded trips' });
    expect(screen.getByText('TEST01')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Track mode' })).not.toBeInTheDocument();
    expect(seen.map.trackPlayheadTime).toBeNull();
    expect(seen.map.trackReplay).toBe(false);
    expect(seen.routeOptions.enabled).toBe(false);
    view.unmount();
  });

  it('opens the exact historical trip when its map endpoint is selected', async () => {
    seen.positions = [
      {
        registrationNumber: 'TEST01',
        latitude: 22,
        longitude: 88,
        vehicle: { vehicleId: 'vehicle-1' },
        eventDateTime: new Date().toISOString(),
      },
    ];
    function Location() {
      const location = useLocation();
      return <output data-testid="history-location">{location.pathname}</output>;
    }
    const view = render(
      <MemoryRouter initialEntries={['/live-tracking?vehicle=TEST01&view=places&placesTab=routes']}>
        <Location />
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    try {
      await screen.findByRole('link', { name: /Old plant → Historical yard/ });
      await waitFor(() =>
        expect(seen.map.places).toEqual(
          expect.arrayContaining([expect.objectContaining({ name: 'Historical yard' })]),
        ),
      );
      const endpoint = seen.map.places.find((place) => place.name === 'Historical yard');
      expect(endpoint.to).toBe('/auto-trips/historical-trip');
      act(() => seen.map.onSelectPlace(endpoint.id));
      expect(screen.getByTestId('history-location')).toHaveTextContent(
        '/auto-trips/historical-trip',
      );
    } finally {
      view.unmount();
      seen.positions = null;
    }
  });

  it('applies Digest status links and restores the filter with browser history', () => {
    function History() {
      const navigate = useNavigate();
      const location = useLocation();
      return (
        <>
          <button onClick={() => navigate(-1)}>Back</button>
          <output>{location.search}</output>
        </>
      );
    }
    render(
      <MemoryRouter initialEntries={['/live-tracking?status=offline']}>
        <History />
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: /^Offline/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: /^Moving/ }));
    expect(screen.getByRole('button', { name: /^Moving/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('?status=moving');
    fireEvent.click(screen.getByRole('button', { name: 'Back', exact: true }));
    expect(screen.getByRole('button', { name: /^Offline/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
  it.each([0, 40])(
    'returns to the fleet when Moving is clicked after selecting a vehicle at %s km/h',
    async (speed) => {
      seen.positions = [
        {
          registrationNumber: 'PICK01',
          latitude: 22,
          longitude: 88,
          speed,
          ignition: speed > 0,
          eventDateTime: new Date().toISOString(),
        },
        {
          registrationNumber: 'MOVE02',
          latitude: 25,
          longitude: 84,
          speed: 35,
          ignition: true,
          eventDateTime: new Date().toISOString(),
        },
      ];
      function Url() {
        const location = useLocation();
        return <output data-testid="fleet-url">{location.search}</output>;
      }
      const view = render(
        <MemoryRouter initialEntries={['/live-tracking']}>
          <Url />
          <LiveTrackingPage />
        </MemoryRouter>,
      );
      try {
        act(() => seen.map.setSelectedId('live-PICK01'));
        await waitFor(() => expect(seen.map.selectedId).toBe('live-PICK01'));
        expect(screen.getByRole('button', { name: 'Back to fleet' })).toBeInTheDocument();
        fireEvent.change(screen.getByRole('searchbox', { name: 'Search vehicles' }), {
          target: { value: 'PICK' },
        });
        fireEvent.click(screen.getByRole('button', { name: /^Moving/ }));
        await waitFor(() => expect(seen.map.selectedId).toBeNull());
        expect(screen.getByTestId('fleet-url')).toHaveTextContent('status=moving');
        expect(screen.getByTestId('fleet-url')).not.toHaveTextContent('vehicle=');
        expect(screen.queryByRole('button', { name: 'Back to fleet' })).not.toBeInTheDocument();
        expect(document.querySelector('.railview--detail.open')).toBeNull();
        expect(seen.map.mapVehicles.some((v) => v.plate === 'MOVE02')).toBe(true);
        expect(seen.map.mapVehicles.every((v) => v.status === 'moving')).toBe(true);
        expect(screen.getByRole('heading', { name: 'Fleet' })).toBeInTheDocument();
        expect(screen.getByRole('searchbox', { name: 'Search vehicles' })).toHaveValue('');
      } finally {
        view.unmount();
        seen.positions = null;
      }
    },
  );
  it('leaves Track mode and removes the replay range when a fleet status is clicked', async () => {
    seen.positions = [
      {
        registrationNumber: 'MOVE02',
        latitude: 25,
        longitude: 84,
        speed: 35,
        ignition: true,
        eventDateTime: new Date().toISOString(),
      },
    ];
    function Url() {
      const location = useLocation();
      return <output data-testid="fleet-url">{location.search}</output>;
    }
    const view = render(
      <MemoryRouter
        initialEntries={[
          '/live-tracking?v=TEST01&vehicle=TEST01&from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z&at=2026-11-03T01:00:00Z',
        ]}
      >
        <Url />
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    try {
      await screen.findByRole('heading', { name: 'Track mode' });
      fireEvent.click(screen.getByRole('button', { name: /^Moving/ }));
      expect(screen.getByTestId('fleet-url').textContent).toBe('?status=moving');
      expect(screen.queryByRole('heading', { name: 'Track mode' })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Fleet' })).toBeInTheDocument();
      expect(seen.map.track).toBeNull();
      expect(seen.map.trackReplay).toBe(false);
      expect(seen.map.isTrailVisible).toBe(false);
      expect(seen.map.selectedId).toBeNull();
      expect(seen.map.mapVehicles.map((v) => v.plate)).toEqual(['MOVE02']);
    } finally {
      view.unmount();
      seen.positions = null;
    }
  });
  it('fits the filtered fleet after leaving replay and can refit while browsing the fleet', async () => {
    vi.stubGlobal('google', {
      maps: {
        LatLngBounds: class {
          points = [];
          extend(point) {
            this.points.push(point);
          }
        },
        event: { addListenerOnce: vi.fn() },
      },
    });
    const map = {
      getBounds: () => null,
      getZoom: () => 14,
      addListener: vi.fn(() => ({ remove: vi.fn() })),
      fitBounds: vi.fn(),
    };
    const position = (registrationNumber, latitude, speed) => ({
      registrationNumber,
      latitude,
      longitude: 84,
      speed,
      ignition: true,
      eventDateTime: new Date().toISOString(),
    });
    seen.positions = [
      position('TEST01', 22, 30),
      position('MOVE02', 25, 35),
      position('PARK03', 26, 0),
    ];
    const view = render(
      <MemoryRouter
        initialEntries={[
          '/live-tracking?status=moving&v=TEST01&from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z',
        ]}
      >
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    try {
      await screen.findByRole('heading', { name: 'Trip log' });
      act(() => seen.map.onMapLoad(map));
      map.fitBounds.mockClear();
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search journey' }), {
        target: { value: 'Plant' },
      });

      fireEvent.click(screen.getByRole('button', { name: 'Fit all' }));

      expect(screen.getByRole('heading', { name: 'Fleet' })).toBeInTheDocument();
      expect(screen.getByRole('searchbox', { name: 'Search vehicles' })).toHaveValue('');
      expect(seen.map.trackReplay).toBe(false);
      expect(seen.map.selectedId).toBeNull();
      expect(map.fitBounds).toHaveBeenCalledOnce();
      expect(map.fitBounds).toHaveBeenCalledWith(
        expect.objectContaining({
          points: [
            { lat: 22, lng: 84 },
            { lat: 25, lng: 84 },
          ],
        }),
        48,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Fit all' }));
      expect(map.fitBounds).toHaveBeenCalledTimes(2);
    } finally {
      view.unmount();
      seen.positions = null;
      vi.unstubAllGlobals();
    }
  });
  const reviewSite = {
    _id: 'review-1',
    name: 'Place to confirm',
    status: 'PROPOSED',
    centroidLat: 22.5,
    centroidLng: 88.3,
  };
  const renderPlaces = () =>
    render(
      <MemoryRouter initialEntries={['/live-tracking?view=places']}>
        <LiveTrackingPage />
      </MemoryRouter>,
    );

  it('removes cached live layers on every off toggle and restores them when enabled', () => {
    writeLayerSelection(defaultLayerSelection());
    const view = renderPlaces();
    for (const [label, mapProp] of [
      ['Places to confirm', 'reviewItems'],
      ['Long idling now', 'idlingRows'],
    ]) {
      const row = screen.getByRole('button', { name: new RegExp(label) });
      expect(row).toHaveClass('lt-place-layer-row');
      if (mapProp === 'reviewItems') expect(row).toHaveTextContent('137');
      expect(row).toHaveAttribute('aria-pressed', 'false');
      expect(seen.map[mapProp]).toEqual([]);
      for (let cycle = 0; cycle < 2; cycle++) {
        fireEvent.click(row);
        expect(row).toHaveAttribute('aria-pressed', 'true');
        expect(row.querySelector('.lt-place-layer-check svg')).not.toBeNull();
        expect(seen.map[mapProp]).toHaveLength(1);
        fireEvent.click(row);
        expect(row).toHaveAttribute('aria-pressed', 'false');
        expect(row.querySelector('.lt-place-layer-check svg')).toBeNull();
        expect(seen.map[mapProp]).toEqual([]);
      }
    }
    view.unmount();
  });

  const openContext = () => {
    const handlers = {};
    act(() =>
      seen.map.onMapLoad({
        getZoom: () => 12,
        addListener: (key, fn) => {
          handlers[key] = fn;
          return { remove() {} };
        },
      }),
    );
    act(() =>
      handlers.contextmenu({
        latLng: { lat: () => 22.5, lng: () => 88.3 },
        domEvent: { clientX: 50, clientY: 50 },
      }),
    );
    return handlers;
  };
  const renderMenuPlaces = () =>
    render(
      <MemoryRouter initialEntries={['/live-tracking?view=places']}>
        <LiveTrackingPage />
      </MemoryRouter>,
    );

  it('draws and saves polygon zones without discarding the draft on a new right click', async () => {
    let resolveSave;
    PlaceHubService.createZone.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );
    const view = renderMenuPlaces();
    const handlers = openContext();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Alert zone here' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Polygon zone' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Draw outline' }));
    act(() => {
      for (const point of [
        { lat: 22, lng: 88 },
        { lat: 23, lng: 88 },
        { lat: 23, lng: 89 },
      ])
        seen.map.onDraftMapClick(point);
    });
    expect(seen.map.draft.polygon).toHaveLength(3);
    act(() => handlers.contextmenu({ latLng: { lat: () => 24, lng: () => 89 } }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(seen.map.draft.polygon).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: /Finish/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
    expect(PlaceHubService.createZone).toHaveBeenCalledWith(
      expect.objectContaining({ geofenceType: 'polygon', polygonPath: expect.any(Array) }),
    );
    act(() => seen.map.onDraftMapClick({ lat: 24, lng: 90 }));
    expect(seen.map.draft.polygon).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    await act(async () => resolveSave({ _id: 'zone' }));
    expect(screen.queryByRole('dialog', { name: 'Alert zone here' })).not.toBeInTheDocument();
    view.unmount();
  });

  it('shows zone save errors and retains the entered data', async () => {
    PlaceHubService.createZone.mockRejectedValueOnce({
      response: { data: { message: 'Zone could not be saved' } },
    });
    const view = renderMenuPlaces();
    openContext();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Alert zone here' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Keep this name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Zone could not be saved'),
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Keep this name');
    view.unmount();
  });

  it('validates declaration limits and selects the saved place using its list ID', async () => {
    ErpSiteService.declare.mockResolvedValueOnce({
      site: { _id: 'saved', name: 'Saved yard', lat: 22.5, lng: 88.3 },
      existing: false,
    });
    const view = renderMenuPlaces();
    openContext();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Make this a place' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('maxlength', '120');
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'x'.repeat(121) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
    expect(screen.getByRole('alert')).toHaveTextContent('2–120');
    expect(ErpSiteService.declare).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Saved yard' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
    await waitFor(() => expect(seen.map.selectedPlaceId).toBe('site:saved'));
    view.unmount();
  });

  it('exits place confirmation by back, close and Escape without submitting an answer', () => {
    const view = renderPlaces();
    for (const method of ['back', 'close', 'escape']) {
      act(() => seen.map.onSelectReviewSite(reviewSite));
      expect(screen.getByLabelText('Place confirmation')).toBeInTheDocument();
      if (method === 'escape') fireEvent.keyDown(window, { key: 'Escape' });
      else
        fireEvent.click(
          screen.getByRole('button', {
            name: method === 'back' ? 'Back to places' : 'Close place confirmation',
          }),
        );
      expect(screen.queryByLabelText('Place confirmation')).not.toBeInTheDocument();
    }
    view.unmount();
  });

  it('returns from fence editing to the same place when cancelled', async () => {
    const view = renderPlaces();
    act(() => seen.map.onSelectReviewSite(reviewSite));
    fireEvent.click(screen.getByRole('button', { name: 'Edit fence' }));
    expect(await screen.findByRole('dialog', { name: 'Edit place' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to place' }));
    expect(screen.queryByRole('dialog', { name: 'Edit place' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Place confirmation')).toHaveTextContent('Place to confirm');
    fireEvent.click(screen.getByRole('button', { name: 'Edit fence' }));
    await screen.findByRole('dialog', { name: 'Edit place' });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Back to place' }), { key: 'Escape' });
    expect(screen.getByLabelText('Place confirmation')).toBeInTheDocument();
    view.unmount();
  });

  it('does not leave a review panel over the route list after switching tabs', () => {
    const view = renderPlaces();
    act(() => seen.map.onSelectReviewSite(reviewSite));
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    expect(screen.queryByLabelText('Place confirmation')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Plant → Depot/ })).toBeInTheDocument();
    view.unmount();
  });
  it('opens places from a direct link and returns to the live fleet', () => {
    const view = render(
      <MemoryRouter initialEntries={['/live-tracking?view=places']}>
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('region', { name: 'Map filters' })).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Search places' }).closest('.rail'),
    ).not.toBeNull();
    expect(document.querySelector('.mapcol input[type=search]')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Fleet' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Toll plazas/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Routes/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    expect(screen.getByRole('tab', { name: 'Routes' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Delivery routes' })).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Search routes' }).closest('.rail'),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Places' }));
    expect(screen.getByRole('tab', { name: 'Places' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Live tracking' }));
    expect(screen.queryByRole('region', { name: 'Map filters' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fleet' })).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Search vehicles' }).closest('.rail'),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Places & routes' }));
    expect(screen.getByRole('region', { name: 'Map filters' })).toBeInTheDocument();
    view.unmount();
  });
  it('defaults the Places routes feed to deliveries and keeps All movements explicit', () => {
    const view = renderPlaces();
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    expect(seen.routeOptions).toMatchObject({ enabled: true, kind: 'delivery' });
    fireEvent.click(screen.getByRole('button', { name: 'All movements', exact: true }));
    expect(seen.routeOptions).toMatchObject({ enabled: true, kind: 'movement' });
    expect(screen.getByRole('heading', { name: 'All movements' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delivery routes', exact: true }));
    expect(seen.routeOptions.kind).toBe('delivery');
    view.unmount();
  });
  it('isolates a selected route and restores the overview on back', () => {
    const view = render(
      <MemoryRouter initialEntries={['/live-tracking?view=places']}>
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Routes' }));
    fireEvent.click(screen.getByRole('button', { name: /Plant → Depot/ }));
    expect(screen.getByRole('dialog', { name: 'Route detail' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Map filters' })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Search routes')).not.toBeInTheDocument();
    expect(seen.map.focusedRoute.id).toBe('route-a');
    for (const layer of [
      'places',
      'extraPlaces',
      'routeLines',
      'reviewItems',
      'tollPlazas',
      'idlingRows',
      'mapVehicles',
    ]) {
      expect(seen.map[layer]).toEqual([]);
    }
    fireEvent.click(screen.getByRole('button', { name: 'All routes' }));
    expect(screen.getByRole('button', { name: /Plant → Depot/ })).toBeInTheDocument();
    expect(seen.map.focusedRoute).toBeNull();
    view.unmount();
  });
  // Both loads used to keep running after the user left the page.
  it('aborts the vehicle list and assignment requests on unmount', () => {
    const view = render(
      <MemoryRouter>
        <LiveTrackingPage />
      </MemoryRouter>,
    );
    expect(seen.signals.vehicles?.aborted).toBe(false);
    expect(seen.signals.assignments?.aborted).toBe(false);
    view.unmount();
    expect(seen.signals.vehicles.aborted).toBe(true);
    expect(seen.signals.assignments.aborted).toBe(true);
  });
});

it('identifies a journey stop then refreshes the same vehicle and range with its saved name', async () => {
  const stop = {
    id: 'stop1',
    startAt: '2026-11-03T01:00:00Z',
    endAt: '2026-11-03T02:00:00Z',
    durationMin: 60,
    lat: 22,
    lng: 88,
    place: null,
  };
  const first = {
    points: [{ t: stop.startAt, lat: 22, lng: 88 }],
    stops: [stop],
    landmarks: [],
    segments: [],
  };
  fleetViewService.getVehicleTrack.mockResolvedValueOnce(first).mockResolvedValueOnce({
    ...first,
    stops: [
      {
        ...stop,
        place: { id: 'saved-site', kind: 'SITE', name: 'Named parking', lat: 22, lng: 88 },
      },
    ],
  });
  apiClient.post.mockResolvedValueOnce({ data: { data: { site: { _id: 'saved-site' } } } });
  render(
    <MemoryRouter
      initialEntries={[
        '/live-tracking?v=TEST01&view=places&from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z',
      ]}
    >
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /Place not identified/ }));
  expect(screen.queryByRole('dialog', { name: 'Identify this place' })).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Name this place' })[0]);
  expect(screen.getByRole('dialog', { name: 'Identify this place' })).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Place name' }), {
    target: { value: 'Named parking' },
  });
  fireEvent.click(screen.getByRole('combobox', { name: 'Place type' }));
  const option = await screen.findByRole('option', { name: 'Parking' });
  // The type picker only commits the option that is highlighted, and a pointer
  // move is what highlights it in a test.
  fireEvent.mouseMove(option);
  fireEvent.pointerDown(option, { pointerType: 'mouse' });
  fireEvent.click(option);
  fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
  expect(await screen.findByRole('button', { name: /Named parking/ })).toBeInTheDocument();
  expect(apiClient.post).toHaveBeenCalledWith(
    '/api/place-intelligence/stops/stop1/identify-place',
    { name: 'Named parking', siteType: 'PARKING' },
    { signal: undefined },
  );
  const [reg, range] = fleetViewService.getVehicleTrack.mock.calls.at(-1);
  expect(reg).toBe('TEST01');
  expect(Date.parse(range.from)).toBe(Date.parse('2026-11-03T00:00:00Z'));
  expect(Date.parse(range.to)).toBe(Date.parse('2026-11-04T00:00:00Z'));
  expect(screen.queryByRole('dialog', { name: 'Identify this place' })).not.toBeInTheDocument();
});

it('opens a deep-linked toll in the existing Places rail, paginates trips, and clears params on close', async () => {
  const plazaId = '507f1f77bcf86cd799439011';
  const prevGet = apiClient.get.getMockImplementation();
  const baseDetail = {
    plaza: {
      placeId: plazaId,
      name: 'Dankuni Toll Plaza',
      state: 'West Bengal',
      nhNo: '19',
      lat: 22.68,
      lng: 88.29,
      crossings: 42,
      trucks: 7,
      trips: 12,
      charges: 42,
      knownInr: 18500,
      unknownPasses: 1,
      acceptedBillInr: 12000,
      estimateInr: 6500,
      manualInr: 0,
      onward: 22,
      returned: 20,
      unknownDirection: 0,
      unattributedCrossings: 0,
    },
    totalTrips: 2,
  };
  apiClient.get.mockImplementation((url, config) => {
    if (url === `/api/tolls/ledger/plazas/${plazaId}`) {
      if (config?.params?.cursor === 'page-2') {
        return Promise.resolve({
          data: {
            data: {
              ...baseDetail,
              trips: [
                {
                  key: 'AUTO_TRIP:507f1f77bcf86cd799439022',
                  tripId: '507f1f77bcf86cd799439022',
                  kind: 'AUTO_TRIP',
                  recordAvailable: true,
                  registrationNumber: 'WB11TEST02',
                  fromName: 'Durgapur',
                  toName: 'Haldia',
                  crossings: 1,
                  firstCrossedAt: '2026-12-18T05:00:00Z',
                  lastCrossedAt: '2026-12-18T05:00:00Z',
                  trackFrom: '2026-12-18T03:00:00Z',
                  trackTo: '2026-12-18T09:00:00Z',
                },
              ],
              nextCursor: null,
            },
          },
        });
      }
      return Promise.resolve({
        data: {
          data: {
            ...baseDetail,
            trips: [
              {
                key: 'AUTO_TRIP:507f1f77bcf86cd799439021',
                tripId: '507f1f77bcf86cd799439021',
                kind: 'AUTO_TRIP',
                recordAvailable: true,
                registrationNumber: 'WB11TEST01',
                fromName: 'Kolkata',
                toName: 'Asansol',
                crossings: 2,
                firstCrossedAt: '2026-12-19T10:00:00Z',
                lastCrossedAt: '2026-12-19T14:00:00Z',
                trackFrom: '2026-12-19T08:00:00Z',
                trackTo: '2026-12-19T18:00:00Z',
              },
            ],
            nextCursor: 'page-2',
          },
        },
      });
    }
    return prevGet ? prevGet(url, config) : pending();
  });

  let loc;
  function Probe() {
    loc = useLocation();
    return null;
  }
  const view = render(
    <MemoryRouter
      initialEntries={[
        `/live-tracking?view=places&placesTab=places&toll=${plazaId}&tollFrom=2026-12-01&tollTo=2026-12-20&tollTruck=truck-1`,
      ]}
    >
      <Probe />
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  try {
    expect(await screen.findByRole('region', { name: 'Toll details' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Dankuni Toll Plaza' })).toBeInTheDocument();
    expect(await screen.findByText('WB11TEST01')).toBeInTheDocument();
    expect(screen.getByText('Selected truck only')).toBeInTheDocument();
    expect(seen.map.selectedTollId).toBe(plazaId);
    expect(seen.map.tollPlazas.some((p) => p.id === plazaId)).toBe(true);
    expect(apiClient.get).toHaveBeenCalledWith(
      `/api/tolls/ledger/plazas/${plazaId}`,
      expect.objectContaining({
        params: { from: '2026-12-01', to: '2026-12-20', vehicleId: 'truck-1', limit: 10 },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load more trips' }));
    expect(await screen.findByText('WB11TEST02')).toBeInTheDocument();
    expect(screen.getByText('WB11TEST01')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All places' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Toll details' })).not.toBeInTheDocument(),
    );
    const params = new URLSearchParams(loc.search);
    expect(params.get('view')).toBe('places');
    expect(params.get('toll')).toBeNull();
    expect(params.get('tollFrom')).toBeNull();
    expect(params.get('tollTruck')).toBeNull();
  } finally {
    view.unmount();
    apiClient.get.mockImplementation(prevGet || pending);
  }
});

it('selects a toll when clicked on the map and clears it on Escape', async () => {
  const plazaId = '507f1f77bcf86cd799439099';
  const prevGet = apiClient.get.getMockImplementation();
  apiClient.get.mockImplementation((url, config) => {
    if (url === `/api/tolls/ledger/plazas/${plazaId}`) {
      return Promise.resolve({
        data: {
          data: {
            plaza: {
              placeId: plazaId,
              name: 'Palsit Toll Plaza',
              state: 'West Bengal',
              nhNo: '19',
              lat: 23.22,
              lng: 87.98,
              crossings: 5,
              trucks: 2,
              trips: 3,
              charges: 5,
              knownInr: 2200,
              unknownPasses: 0,
              acceptedBillInr: 2200,
              estimateInr: 0,
              manualInr: 0,
              onward: 3,
              returned: 2,
              unknownDirection: 0,
              unattributedCrossings: 0,
            },
            totalTrips: 0,
            trips: [],
            nextCursor: null,
          },
        },
      });
    }
    return prevGet ? prevGet(url, config) : pending();
  });

  const view = render(
    <MemoryRouter initialEntries={['/live-tracking?view=places&placesTab=places']}>
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  try {
    await waitFor(() => expect(typeof seen.map?.onSelectToll).toBe('function'));
    act(() =>
      seen.map.onSelectToll({ id: plazaId, name: 'Palsit Toll Plaza', lat: 23.22, lng: 87.98 }),
    );
    expect(await screen.findByRole('heading', { name: 'Palsit Toll Plaza' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Toll details' })).not.toBeInTheDocument(),
    );
  } finally {
    view.unmount();
    apiClient.get.mockImplementation(prevGet || pending);
  }
});

it('opens a deep-linked toll in the existing Places rail, paginates trips, and clears params on close', async () => {
  const plazaId = '507f1f77bcf86cd799439011';
  const prevGet = apiClient.get.getMockImplementation();
  const baseDetail = {
    plaza: {
      placeId: plazaId,
      name: 'Dankuni Toll Plaza',
      state: 'West Bengal',
      nhNo: '19',
      lat: 22.68,
      lng: 88.29,
      crossings: 42,
      trucks: 7,
      trips: 12,
      charges: 42,
      knownInr: 18500,
      unknownPasses: 1,
      acceptedBillInr: 12000,
      estimateInr: 6500,
      manualInr: 0,
      onward: 22,
      returned: 20,
      unknownDirection: 0,
      unattributedCrossings: 0,
    },
    totalTrips: 2,
  };
  apiClient.get.mockImplementation((url, config) => {
    if (url === `/api/tolls/ledger/plazas/${plazaId}`) {
      if (config?.params?.cursor === 'page-2') {
        return Promise.resolve({
          data: {
            data: {
              ...baseDetail,
              trips: [
                {
                  key: 'AUTO_TRIP:507f1f77bcf86cd799439022',
                  tripId: '507f1f77bcf86cd799439022',
                  kind: 'AUTO_TRIP',
                  recordAvailable: true,
                  registrationNumber: 'WB11TEST02',
                  fromName: 'Durgapur',
                  toName: 'Haldia',
                  crossings: 1,
                  firstCrossedAt: '2026-12-18T05:00:00Z',
                  lastCrossedAt: '2026-12-18T05:00:00Z',
                  trackFrom: '2026-12-18T03:00:00Z',
                  trackTo: '2026-12-18T09:00:00Z',
                },
              ],
              nextCursor: null,
            },
          },
        });
      }
      return Promise.resolve({
        data: {
          data: {
            ...baseDetail,
            trips: [
              {
                key: 'AUTO_TRIP:507f1f77bcf86cd799439021',
                tripId: '507f1f77bcf86cd799439021',
                kind: 'AUTO_TRIP',
                recordAvailable: true,
                registrationNumber: 'WB11TEST01',
                fromName: 'Kolkata',
                toName: 'Asansol',
                crossings: 2,
                firstCrossedAt: '2026-12-19T10:00:00Z',
                lastCrossedAt: '2026-12-19T14:00:00Z',
                trackFrom: '2026-12-19T08:00:00Z',
                trackTo: '2026-12-19T18:00:00Z',
              },
            ],
            nextCursor: 'page-2',
          },
        },
      });
    }
    return prevGet ? prevGet(url, config) : pending();
  });

  let loc;
  function Probe() {
    loc = useLocation();
    return null;
  }
  const view = render(
    <MemoryRouter
      initialEntries={[
        `/live-tracking?view=places&placesTab=places&toll=${plazaId}&tollFrom=2026-12-01&tollTo=2026-12-20&tollTruck=truck-1`,
      ]}
    >
      <Probe />
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  try {
    expect(await screen.findByRole('region', { name: 'Toll details' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Dankuni Toll Plaza' })).toBeInTheDocument();
    expect(await screen.findByText('WB11TEST01')).toBeInTheDocument();
    expect(screen.getByText('Selected truck only')).toBeInTheDocument();
    expect(seen.map.selectedTollId).toBe(plazaId);
    expect(seen.map.tollPlazas.some((p) => p.id === plazaId)).toBe(true);
    expect(apiClient.get).toHaveBeenCalledWith(
      `/api/tolls/ledger/plazas/${plazaId}`,
      expect.objectContaining({
        params: { from: '2026-12-01', to: '2026-12-20', vehicleId: 'truck-1', limit: 10 },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load more trips' }));
    expect(await screen.findByText('WB11TEST02')).toBeInTheDocument();
    expect(screen.getByText('WB11TEST01')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All places' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Toll details' })).not.toBeInTheDocument(),
    );
    const params = new URLSearchParams(loc.search);
    expect(params.get('view')).toBe('places');
    expect(params.get('toll')).toBeNull();
    expect(params.get('tollFrom')).toBeNull();
    expect(params.get('tollTruck')).toBeNull();
  } finally {
    view.unmount();
    apiClient.get.mockImplementation(prevGet || pending);
  }
});

it('selects a toll when clicked on the map and clears it on Escape', async () => {
  const plazaId = '507f1f77bcf86cd799439099';
  const prevGet = apiClient.get.getMockImplementation();
  apiClient.get.mockImplementation((url, config) => {
    if (url === `/api/tolls/ledger/plazas/${plazaId}`) {
      return Promise.resolve({
        data: {
          data: {
            plaza: {
              placeId: plazaId,
              name: 'Palsit Toll Plaza',
              state: 'West Bengal',
              nhNo: '19',
              lat: 23.22,
              lng: 87.98,
              crossings: 5,
              trucks: 2,
              trips: 3,
              charges: 5,
              knownInr: 2200,
              unknownPasses: 0,
              acceptedBillInr: 2200,
              estimateInr: 0,
              manualInr: 0,
              onward: 3,
              returned: 2,
              unknownDirection: 0,
              unattributedCrossings: 0,
            },
            totalTrips: 0,
            trips: [],
            nextCursor: null,
          },
        },
      });
    }
    return prevGet ? prevGet(url, config) : pending();
  });

  const view = render(
    <MemoryRouter initialEntries={['/live-tracking?view=places&placesTab=places']}>
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  try {
    await waitFor(() => expect(typeof seen.map?.onSelectToll).toBe('function'));
    act(() =>
      seen.map.onSelectToll({ id: plazaId, name: 'Palsit Toll Plaza', lat: 23.22, lng: 87.98 }),
    );
    expect(await screen.findByRole('heading', { name: 'Palsit Toll Plaza' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Toll details' })).not.toBeInTheDocument(),
    );
  } finally {
    view.unmount();
    apiClient.get.mockImplementation(prevGet || pending);
  }
});

it('opens named journey landmarks in a details modal', async () => {
  fleetViewService.getVehicleTrack.mockResolvedValueOnce({
    points: [],
    stops: [],
    segments: [],
    landmarks: [
      {
        id: 'poi1',
        kind: 'POI',
        name: 'Nearby dhaba',
        category: 'DHABA',
        lat: 22,
        lng: 88,
        distanceFromPathM: 41,
      },
    ],
  });
  render(
    <MemoryRouter initialEntries={['/live-tracking?v=TEST01&view=places']}>
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /Nearby dhaba/ }));
  expect(screen.queryByRole('dialog', { name: 'Nearby dhaba' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View details' }));
  expect(screen.getByRole('dialog', { name: 'Nearby dhaba' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Nearby dhaba' })).toBeInTheDocument();
});

it('identifies a moving GPS location then refreshes the same vehicle and range with its saved name', async () => {
  const stop = {
    id: 'stop1',
    startAt: '2026-11-03T01:00:00Z',
    endAt: '2026-11-03T02:00:00Z',
    durationMin: 60,
    lat: 22,
    lng: 88,
    place: null,
  };
  const first = {
    points: [
      { t: stop.startAt, lat: 22, lng: 88, speedKmh: 40 },
      { t: stop.endAt, lat: 23, lng: 89, speedKmh: 40 },
    ],
    stops: [],
    landmarks: [],
    segments: [],
  };
  fleetViewService.getVehicleTrack.mockResolvedValueOnce(first).mockResolvedValueOnce({
    ...first,
    points: [
      {
        ...first.points[0],
        place: { id: 'saved-site', kind: 'SITE', name: 'Named parking', lat: 22, lng: 88 },
      },
      first.points[1],
    ],
  });
  apiClient.post.mockResolvedValueOnce({ data: { data: { site: { _id: 'saved-site' } } } });
  render(
    <MemoryRouter
      initialEntries={[
        '/live-tracking?v=TEST01&view=places&from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z',
      ]}
    >
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  fireEvent.click((await screen.findAllByRole('button', { name: /Place not identified/ }))[0]);
  expect(screen.queryByRole('dialog', { name: 'Identify this place' })).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Name this place' })[0]);
  expect(screen.getByRole('dialog', { name: 'Identify this place' })).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Place name' }), {
    target: { value: 'Named parking' },
  });
  fireEvent.click(screen.getByRole('combobox', { name: 'Place type' }));
  const option = await screen.findByRole('option', { name: 'Parking' });
  // The type picker only commits the option that is highlighted, and a pointer
  // move is what highlights it in a test.
  fireEvent.mouseMove(option);
  fireEvent.pointerDown(option, { pointerType: 'mouse' });
  fireEvent.click(option);
  fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
  expect(await screen.findByRole('button', { name: /Named parking/ })).toBeInTheDocument();
  expect(apiClient.post).toHaveBeenCalledWith(
    '/api/place-intelligence/track-points/identify-place',
    { name: 'Named parking', siteType: 'PARKING', registrationNumber: 'TEST01', at: stop.startAt },
    { signal: undefined },
  );
  const [reg, range] = fleetViewService.getVehicleTrack.mock.calls.at(-1);
  expect(reg).toBe('TEST01');
  expect(Date.parse(range.from)).toBe(Date.parse('2026-11-03T00:00:00Z'));
  expect(Date.parse(range.to)).toBe(Date.parse('2026-11-04T00:00:00Z'));
  expect(screen.queryByRole('dialog', { name: 'Identify this place' })).not.toBeInTheDocument();
});

it('opens a deep-linked toll in the existing Places rail, paginates trips, and clears params on close', async () => {
  const plazaId = '507f1f77bcf86cd799439011';
  const prevGet = apiClient.get.getMockImplementation();
  const baseDetail = {
    plaza: {
      placeId: plazaId,
      name: 'Dankuni Toll Plaza',
      state: 'West Bengal',
      nhNo: '19',
      lat: 22.68,
      lng: 88.29,
      crossings: 42,
      trucks: 7,
      trips: 12,
      charges: 42,
      knownInr: 18500,
      unknownPasses: 1,
      acceptedBillInr: 12000,
      estimateInr: 6500,
      manualInr: 0,
      onward: 22,
      returned: 20,
      unknownDirection: 0,
      unattributedCrossings: 0,
    },
    totalTrips: 2,
  };
  apiClient.get.mockImplementation((url, config) => {
    if (url === `/api/tolls/ledger/plazas/${plazaId}`) {
      if (config?.params?.cursor === 'page-2') {
        return Promise.resolve({
          data: {
            data: {
              ...baseDetail,
              trips: [
                {
                  key: 'AUTO_TRIP:507f1f77bcf86cd799439022',
                  tripId: '507f1f77bcf86cd799439022',
                  kind: 'AUTO_TRIP',
                  recordAvailable: true,
                  registrationNumber: 'WB11TEST02',
                  fromName: 'Durgapur',
                  toName: 'Haldia',
                  crossings: 1,
                  firstCrossedAt: '2026-12-18T05:00:00Z',
                  lastCrossedAt: '2026-12-18T05:00:00Z',
                  trackFrom: '2026-12-18T03:00:00Z',
                  trackTo: '2026-12-18T09:00:00Z',
                },
              ],
              nextCursor: null,
            },
          },
        });
      }
      return Promise.resolve({
        data: {
          data: {
            ...baseDetail,
            trips: [
              {
                key: 'AUTO_TRIP:507f1f77bcf86cd799439021',
                tripId: '507f1f77bcf86cd799439021',
                kind: 'AUTO_TRIP',
                recordAvailable: true,
                registrationNumber: 'WB11TEST01',
                fromName: 'Kolkata',
                toName: 'Asansol',
                crossings: 2,
                firstCrossedAt: '2026-12-19T10:00:00Z',
                lastCrossedAt: '2026-12-19T14:00:00Z',
                trackFrom: '2026-12-19T08:00:00Z',
                trackTo: '2026-12-19T18:00:00Z',
              },
            ],
            nextCursor: 'page-2',
          },
        },
      });
    }
    return prevGet ? prevGet(url, config) : pending();
  });

  let loc;
  function Probe() {
    loc = useLocation();
    return null;
  }
  const view = render(
    <MemoryRouter
      initialEntries={[
        `/live-tracking?view=places&placesTab=places&toll=${plazaId}&tollFrom=2026-12-01&tollTo=2026-12-20&tollTruck=truck-1`,
      ]}
    >
      <Probe />
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  try {
    expect(await screen.findByRole('region', { name: 'Toll details' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Dankuni Toll Plaza' })).toBeInTheDocument();
    expect(await screen.findByText('WB11TEST01')).toBeInTheDocument();
    expect(screen.getByText('Selected truck only')).toBeInTheDocument();
    expect(seen.map.selectedTollId).toBe(plazaId);
    expect(seen.map.tollPlazas.some((p) => p.id === plazaId)).toBe(true);
    expect(apiClient.get).toHaveBeenCalledWith(
      `/api/tolls/ledger/plazas/${plazaId}`,
      expect.objectContaining({
        params: { from: '2026-12-01', to: '2026-12-20', vehicleId: 'truck-1', limit: 10 },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load more trips' }));
    expect(await screen.findByText('WB11TEST02')).toBeInTheDocument();
    expect(screen.getByText('WB11TEST01')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All places' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Toll details' })).not.toBeInTheDocument(),
    );
    const params = new URLSearchParams(loc.search);
    expect(params.get('view')).toBe('places');
    expect(params.get('toll')).toBeNull();
    expect(params.get('tollFrom')).toBeNull();
    expect(params.get('tollTruck')).toBeNull();
  } finally {
    view.unmount();
    apiClient.get.mockImplementation(prevGet || pending);
  }
});

it('selects a toll when clicked on the map and clears it on Escape', async () => {
  const plazaId = '507f1f77bcf86cd799439099';
  const prevGet = apiClient.get.getMockImplementation();
  apiClient.get.mockImplementation((url, config) => {
    if (url === `/api/tolls/ledger/plazas/${plazaId}`) {
      return Promise.resolve({
        data: {
          data: {
            plaza: {
              placeId: plazaId,
              name: 'Palsit Toll Plaza',
              state: 'West Bengal',
              nhNo: '19',
              lat: 23.22,
              lng: 87.98,
              crossings: 5,
              trucks: 2,
              trips: 3,
              charges: 5,
              knownInr: 2200,
              unknownPasses: 0,
              acceptedBillInr: 2200,
              estimateInr: 0,
              manualInr: 0,
              onward: 3,
              returned: 2,
              unknownDirection: 0,
              unattributedCrossings: 0,
            },
            totalTrips: 0,
            trips: [],
            nextCursor: null,
          },
        },
      });
    }
    return prevGet ? prevGet(url, config) : pending();
  });

  const view = render(
    <MemoryRouter initialEntries={['/live-tracking?view=places&placesTab=places']}>
      <LiveTrackingPage />
    </MemoryRouter>,
  );
  try {
    await waitFor(() => expect(typeof seen.map?.onSelectToll).toBe('function'));
    act(() =>
      seen.map.onSelectToll({ id: plazaId, name: 'Palsit Toll Plaza', lat: 23.22, lng: 87.98 }),
    );
    expect(await screen.findByRole('heading', { name: 'Palsit Toll Plaza' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Toll details' })).not.toBeInTheDocument(),
    );
  } finally {
    view.unmount();
    apiClient.get.mockImplementation(prevGet || pending);
  }
});
