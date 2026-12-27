import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { getPeriod, resolvePlace, live } = vi.hoisted(() => ({
  live: { positions: [], isLoading: false },
  getPeriod: vi.fn(),
  resolvePlace: vi.fn(),
}));

vi.mock('@/hooks/usePageLayout', () => ({ useFullPageLayout: () => {} }));
vi.mock('../IdlingConsole/IdlingConsoleService.js', () => ({
  default: { getPeriod },
}));
vi.mock('../../hooks/useLivePositions', () => ({ useLivePositions: () => live }));
vi.mock('../../services/PlaceService', () => ({
  resolvePlace,
}));
// The vehicle picker fetches the fleet from the server when opened; stub it.
vi.mock('../Reports/reports/ReportEntityPicker', () => ({
  VehiclePicker: () => <div data-testid="vehicle-picker" />,
}));

import IdlingPage from './IdlingPage';

const EVENTS = [
  {
    _id: 'e1',
    lat: 22.57,
    lng: 88.36,
    durationMin: 45,
    rupees: 50,
    legitimacy: 'excess',
    zoneName: null,
    registrationNumber: 'WB11A1111',
    startAt: '2026-12-01T06:00:00Z',
    endAt: '2026-12-01T06:45:00Z',
  },
  {
    _id: 'e2',
    lat: 22.5701,
    lng: 88.3601,
    durationMin: 30,
    rupees: 40,
    legitimacy: 'excess',
    zoneName: null,
    registrationNumber: 'WB11B2222',
    startAt: '2026-12-02T04:00:00Z',
    endAt: '2026-12-02T04:30:00Z',
  },
];

function renderPage(url = '/idling') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/idling" element={<IdlingPage />} />
        <Route path="/idling/spot/:spotId" element={<p>spot route</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IdlingPage', () => {
  beforeEach(() => {
    getPeriod.mockResolvedValue({
      data: EVENTS,
      spots: [
        {
          id: 'idle:9028:35344',
          lat: 22.57,
          lng: 88.36,
          hours: 1.25,
          rupees: 90,
          excessRupees: 90,
          excessShare: 1,
          events: 2,
          trucks: ['WB11A1111', 'WB11B2222'],
          zoneNames: EVENTS[0].zoneName ? [EVENTS[0].zoneName] : [],
          lastAt: EVENTS[1].endAt,
        },
      ],
      totals: {
        hours: 1.25,
        excessRupees: 90,
        spots: 1,
        trucks: 2,
        measuredHours: 1.25,
        events: 2,
      },
      meta: { complete: true },
    });
    resolvePlace.mockResolvedValue(null);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows the four KPIs and the spots table', async () => {
    renderPage();
    // The page owns its heading; the Navbar top-bar title is suppressed for /idling.
    expect(screen.getByRole('heading', { name: 'Idling' })).toBeInTheDocument();
    expect(screen.getByText(/Where your fleet idles/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Unnamed area')).toBeInTheDocument());
    // KPI labels (unique to the cards; "Idle time" is also a column header).
    expect(screen.getByText('Excess idle cost')).toBeInTheDocument();
    expect(screen.getByText('Idling spots')).toBeInTheDocument();
    expect(screen.getByText('Trucks idling')).toBeInTheDocument();
    expect(screen.getAllByText('Excess idle time').length).toBeGreaterThan(0);
    // Two trucks idled, grouped into one spot.
    expect(screen.getByText('1 spot')).toBeInTheDocument();
  });

  it('opens the live list of the trucks it counts', async () => {
    const at = new Date().toISOString();
    const row = (registrationNumber, status, over = {}) => ({
      registrationNumber,
      eventDateTime: at,
      latitude: 22.5,
      longitude: 88.3,
      view: { status, isOffline: false, lastFixAt: at, hasPosition: true, offlineAfterMin: 60 },
      ...over,
    });
    live.positions = [
      row('WB01ZZ0001', 'idling'),
      row('WB01ZZ0002', 'idling'),
      row('WB01ZZ0003', 'moving'),
      row('WB01ZZ0004', 'stopped'),
    ];
    try {
      renderPage();
      const link = await screen.findByRole('link', { name: /2 trucks idling now/ });
      expect(link).toHaveAttribute('href', '/live-tracking?status=idling');
    } finally {
      live.positions = [];
    }
  });

  it('routes to the spot detail on row click', async () => {
    renderPage();
    const cell = await screen.findByText('Unnamed area');
    fireEvent.click(cell);
    expect(await screen.findByText(/spot route/)).toBeInTheDocument();
  });

  it('uses complete backend totals and explains unpriced, key-on and unverified time', async () => {
    getPeriod.mockResolvedValueOnce({
      data: EVENTS,
      spots: [],
      totals: {
        hours: 32,
        excessRupees: 68,
        spots: 58,
        trucks: 12,
        measuredHours: 1,
        estimatedHours: 3,
        unpricedHours: 28,
        partial: true,
        ignitionHours: 2,
        potentialRupees: 180,
        unverifiedHours: 4,
      },
    });
    renderPage();
    expect(await screen.findByText('32 h')).toBeInTheDocument();
    expect(screen.getByText('₹68')).toBeInTheDocument();
    expect(screen.getByText(/28 h unpriced/)).toBeInTheDocument();
    expect(screen.getByText(/Cost is a partial total/)).toBeInTheDocument();
    expect(screen.getByText('Key on while standing: 2.0 h, up to ₹180')).toBeInTheDocument();
    expect(screen.getByText(/Unverified stop time: 4.0 h/)).toBeInTheDocument();
    expect(getPeriod).toHaveBeenCalledWith(
      expect.objectContaining({ from: expect.stringContaining('+05:30') }),
      expect.anything(),
    );
  });

  it('shows a duration split even when the excess stop has no fuel price', async () => {
    getPeriod.mockResolvedValueOnce({
      data: [
        { ...EVENTS[0], durationMin: 60, rupees: null },
        { ...EVENTS[1], durationMin: 60, legitimacy: 'short', rupees: 100 },
      ],
      spots: [
        {
          id: 'idle:9028:35344',
          lat: 22.57,
          lng: 88.36,
          hours: 1,
          excessRupees: null,
          excessShare: null,
          events: 2,
          trucks: ['WB11A1111'],
          zoneNames: ['Mixed spot'],
          partial: true,
          unpricedHours: 1,
        },
      ],
      totals: {
        hours: 1,
        excessRupees: null,
        spots: 1,
        trucks: 1,
        partial: true,
        unpricedHours: 1,
      },
    });
    renderPage();
    expect(await screen.findByText('50% excess · 50% short')).toBeInTheDocument();
    expect(screen.getByText('50% excess')).toBeInTheDocument();
    expect(screen.queryByText(/100% short/)).toBeNull();
    expect(
      within(screen.getByRole('row', { name: /Mixed spot/ })).getByText('Unpriced'),
    ).toBeInTheDocument();
  });

  it('sorts excess waste by money and the distribution by duration share', async () => {
    getPeriod.mockResolvedValueOnce({
      data: [
        { ...EVENTS[0], lat: 22, lng: 88, durationMin: 60, rupees: 1000 },
        { ...EVENTS[0], lat: 22, lng: 88, durationMin: 1140, legitimacy: 'short', rupees: 0 },
        { ...EVENTS[1], lat: 23, lng: 88, durationMin: 60, rupees: 10 },
      ],
      spots: [
        {
          id: 'idle:8800:35200',
          hours: 1,
          excessRupees: 1000,
          events: 2,
          trucks: [],
          zoneNames: ['Expensive older'],
          lastAt: '2026-12-01',
        },
        {
          id: 'idle:9200:35200',
          hours: 1,
          excessRupees: 10,
          events: 1,
          trucks: [],
          zoneNames: ['Cheap newer'],
          lastAt: '2026-12-02',
        },
      ],
      totals: { hours: 2, excessRupees: 1010, spots: 2, trucks: 2 },
    });
    renderPage();
    await screen.findByText('Cheap newer');
    const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
    // High first is the start; one click turns it around, there is no "off" state.
    expect(rows()[0]).toHaveTextContent('Expensive older');
    fireEvent.click(screen.getByRole('button', { name: 'Excess waste' }));
    expect(rows()[0]).toHaveTextContent('Cheap newer');
    expect(rows()[1]).toHaveTextContent('Expensive older');
    // Another column starts high as well.
    fireEvent.click(screen.getByRole('button', { name: 'Excess · short' }));
    expect(rows()[0]).toHaveTextContent('Cheap newer');
    fireEvent.click(screen.getByRole('button', { name: 'Excess · short' }));
    expect(rows()[0]).toHaveTextContent('Expensive older');
    expect(rows()[0]).toHaveTextContent('5% excess');
  });

  it('says "Not measured" for a spot with key-on time only, last in both orders', async () => {
    const spot = (id, name, over) => ({
      id,
      zoneNames: [name],
      hours: 0,
      allIdleHours: 0,
      ignitionHours: 0,
      unverifiedHours: 0,
      excessRupees: 0,
      events: 1,
      trucks: ['WB01ZZ0001'],
      ...over,
    });
    getPeriod.mockResolvedValueOnce({
      data: [],
      spots: [
        spot('a', 'Short stops only', { allIdleHours: 0.07 }),
        spot('b', 'Key on only', { ignitionHours: 0.34, potentialRupees: 26 }),
        spot('c', 'Long idling', {
          hours: 0.5,
          allIdleHours: 0.5,
          excessEvents: 1,
          excessRupees: 60,
        }),
      ],
      totals: { hours: 0.5, allIdleHours: 0.57, ignitionHours: 0.34, excessRupees: 60, spots: 3 },
    });
    renderPage();
    await screen.findByText('Key on only');
    const names = () =>
      within(screen.getByRole('table'))
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.querySelector('strong').textContent);
    expect(names()).toEqual(['Long idling', 'Short stops only', 'Key on only']);
    fireEvent.click(screen.getByRole('button', { name: 'Excess waste' }));
    expect(names()).toEqual(['Short stops only', 'Long idling', 'Key on only']);

    const keyOnRow = within(screen.getByRole('row', { name: /Key on only/ }));
    expect(keyOnRow.getAllByText('Not measured')).toHaveLength(3);
    expect(keyOnRow.getByText('20 min')).toBeInTheDocument();
    expect(keyOnRow.getByText('up to ₹26')).toBeInTheDocument();
    expect(keyOnRow.queryByText('₹0')).toBeNull();
    expect(
      within(screen.getByRole('row', { name: /Long idling/ })).getByText('30 min'),
    ).toBeInTheDocument();
  });

  it('starts again at page one after a header click', async () => {
    getPeriod.mockResolvedValueOnce({
      data: [],
      spots: Array.from({ length: 30 }, (_, i) => ({
        id: `s${i}`,
        zoneNames: [`Spot ${String(i).padStart(2, '0')}`],
        hours: i + 1,
        excessRupees: i + 1,
        events: 1,
        trucks: [],
      })),
      totals: { hours: 465, excessRupees: 465, spots: 30, trucks: 1 },
    });
    renderPage();
    await screen.findByText('Spot 29');
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByText('Spot 00')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Excess idle time' }));
    expect(screen.getByText('Spot 29')).toBeInTheDocument();
  });

  it('names one row per site and shows the short stops on their own line', async () => {
    getPeriod.mockResolvedValueOnce({
      data: [
        { ...EVENTS[0], spotId: 'site:1', placeName: 'AMBUJA PLANT', durationMin: 25 },
        // Another grid cell of the same yard.
        { ...EVENTS[1], spotId: 'site:1', lat: 22.58, durationMin: 75, legitimacy: 'short' },
      ],
      spots: [
        {
          id: 'site:1',
          placeName: 'AMBUJA PLANT',
          cellIds: ['idle:9028:35344', 'idle:9032:35344'],
          lat: 22.575,
          lng: 88.36,
          hours: 0.42,
          excessEvents: 1,
          excessRupees: 50,
          events: 2,
          trucks: ['WB11A1111'],
          zoneNames: [],
        },
      ],
      totals: {
        hours: 0.42,
        excessRupees: 50,
        spots: 1,
        trucks: 1,
        shortHours: 125.81,
        shortEvents: 1307,
        shortRupees: 27914,
        shortUnpricedHours: 0,
      },
      meta: { idleThresholdMin: 20 },
    });
    renderPage();
    const row = await screen.findByRole('row', { name: /AMBUJA PLANT/ });
    expect(within(row).getByText('1 excess stop')).toBeInTheDocument();
    expect(within(row).getByText('25% excess · 75% short')).toBeInTheDocument();
    expect(
      screen.getByText(/Short stops \(under 20 min\): .*1,307 stops · ₹27,914\. Not counted/),
    ).toBeInTheDocument();
    expect(screen.getByText(/In stops of 20 min or more/)).toBeInTheDocument();
  });

  it('shows chart loading, an API failure and retry before a successful empty result', async () => {
    let reject;
    getPeriod.mockImplementationOnce(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Chart View' }));
    expect(screen.getByText('Loading chart data…')).toBeInTheDocument();
    reject(new Error('history unavailable'));
    expect(await screen.findByText('Could not load chart data.')).toBeInTheDocument();
    expect(screen.queryByText('No idling recorded for this period and filter.')).toBeNull();
    getPeriod.mockResolvedValueOnce({
      data: [],
      spots: [],
      totals: { hours: 0, spots: 0, trucks: 0, excessRupees: 0 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findAllByText('No idling recorded for this period and filter.'),
    ).not.toHaveLength(0);
    expect(screen.queryByText('Could not load chart data.')).toBeNull();
  });

  it('resolves unnamed spots client-side, skips server-named and invalid coords, and ignores UNMAPPED', async () => {
    resolvePlace.mockImplementation(async (lat) => {
      if (lat === 22.57) {
        return { label: '150 m from Hotel Blue Moon', sub: 'Panagarh', source: 'LANDMARK' };
      }
      if (lat === 22.6) {
        return { label: 'Unmapped location', sub: 'Durgapur nearby', source: 'UNMAPPED' };
      }
      return null;
    });
    getPeriod.mockResolvedValueOnce({
      data: EVENTS,
      spots: [
        {
          id: 'idle:9028:35344',
          lat: 22.57,
          lng: 88.36,
          hours: 1.25,
          excessRupees: 90,
          events: 2,
          trucks: ['WB11A1111'],
          zoneNames: [],
        },
        {
          id: 'idle:9040:35344',
          lat: 22.6,
          lng: 88.36,
          hours: 0.5,
          excessRupees: 40,
          events: 1,
          trucks: ['WB11B2222'],
          zoneNames: [],
        },
        {
          id: 'site:named',
          placeName: 'Server Named Plant',
          lat: 22.65,
          lng: 88.4,
          hours: 0.5,
          excessRupees: 35,
          events: 1,
          trucks: ['WB11D4444'],
          zoneNames: [],
        },
        {
          id: 'idle:named',
          lat: 22.7,
          lng: 88.4,
          hours: 0.5,
          excessRupees: 30,
          events: 1,
          trucks: ['WB11C3333'],
          zoneNames: ['Plant Gate'],
        },
        {
          id: 'idle:bad-null',
          lat: null,
          lng: 88.4,
          hours: 0.25,
          excessRupees: 10,
          events: 1,
          trucks: [],
          zoneNames: [],
        },
        {
          id: 'idle:bad-str',
          lat: '22.8',
          lng: '88.5',
          hours: 0.25,
          excessRupees: 5,
          events: 1,
          trucks: [],
          zoneNames: [],
        },
      ],
      totals: { hours: 3.25, excessRupees: 210, spots: 6, trucks: 4, events: 7 },
      meta: { complete: true },
    });

    renderPage();
    expect(await screen.findByText('150 m from Hotel Blue Moon')).toBeInTheDocument();
    expect(screen.getByText('Panagarh')).toBeInTheDocument();
    expect(screen.getByText('Server Named Plant')).toBeInTheDocument();
    expect(screen.getByText('Plant Gate')).toBeInTheDocument();
    expect(screen.queryByText('Unmapped location')).toBeNull();
    // Only the two valid unnamed numeric spots should call resolvePlace.
    expect(resolvePlace).toHaveBeenCalledTimes(2);
    expect(resolvePlace).toHaveBeenCalledWith(22.57, 88.36);
    expect(resolvePlace).toHaveBeenCalledWith(22.6, 88.36);
  });

  it('searches and sorts spots by their resolved place names', async () => {
    resolvePlace.mockImplementation(async (lat) => {
      if (lat === 22.57) return { label: 'Zulu Junction', sub: 'West Bengal', source: 'MASTER' };
      if (lat === 22.6) return { label: 'Alpha Crossing', sub: 'Asansol', source: 'MASTER' };
      return null;
    });
    getPeriod.mockResolvedValueOnce({
      data: EVENTS,
      spots: [
        {
          id: 's1',
          lat: 22.57,
          lng: 88.36,
          hours: 2,
          excessRupees: 100,
          events: 1,
          trucks: [],
          zoneNames: [],
        },
        {
          id: 's2',
          lat: 22.6,
          lng: 88.36,
          hours: 1,
          excessRupees: 50,
          events: 1,
          trucks: [],
          zoneNames: [],
        },
      ],
      totals: { hours: 3, excessRupees: 150, spots: 2, trucks: 0 },
    });

    renderPage();
    await screen.findByText('Zulu Junction');
    await screen.findByText('Alpha Crossing');

    const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
    fireEvent.click(screen.getByRole('button', { name: 'Location' }));
    expect(rows()[0]).toHaveTextContent('Alpha Crossing');
    expect(rows()[1]).toHaveTextContent('Zulu Junction');
    fireEvent.click(screen.getByRole('button', { name: 'Location' }));
    expect(rows()[0]).toHaveTextContent('Zulu Junction');
    expect(rows()[1]).toHaveTextContent('Alpha Crossing');

    fireEvent.change(screen.getByLabelText('Search place or vehicle'), {
      target: { value: 'asansol' },
    });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('Alpha Crossing');
  });

  it('re-resolves when a spot centroid shifts to a new coordinate', async () => {
    resolvePlace.mockImplementation(async (lat) => {
      if (lat === 22.57) return { label: 'Old Centroid Place', sub: 'Sub A', source: 'MASTER' };
      if (lat === 22.58) return { label: 'New Centroid Place', sub: 'Sub B', source: 'MASTER' };
      return null;
    });
    getPeriod.mockResolvedValueOnce({
      data: EVENTS,
      spots: [
        {
          id: 'idle:9028:35344',
          lat: 22.57,
          lng: 88.36,
          hours: 1,
          excessRupees: 50,
          events: 1,
          trucks: [],
          zoneNames: [],
        },
      ],
      totals: { hours: 1, excessRupees: 50, spots: 1, trucks: 0 },
    });

    renderPage();
    expect(await screen.findByText('Old Centroid Place')).toBeInTheDocument();

    getPeriod.mockResolvedValueOnce({
      data: EVENTS,
      spots: [
        {
          id: 'idle:9028:35344',
          lat: 22.58,
          lng: 88.36,
          hours: 1,
          excessRupees: 50,
          events: 1,
          trucks: [],
          zoneNames: [],
        },
      ],
      totals: { hours: 1, excessRupees: 50, spots: 1, trucks: 0 },
    });
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(await screen.findByText('New Centroid Place')).toBeInTheDocument();
  });

  it('asks for the chosen hours and names them', async () => {
    renderPage('/idling?from=2026-11-05&to=2026-11-05');
    fireEvent.click(await screen.findByRole('button', { name: 'Pick dates' }));
    fireEvent.change(await screen.findByLabelText('From time'), { target: { value: '11:00' } });
    fireEvent.change(screen.getByLabelText('To time'), { target: { value: '13:00' } });
    getPeriod.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findAllByText(/5 Nov 2026, 11:00 – 13:00/)).not.toHaveLength(0);
    expect(getPeriod).toHaveBeenCalledWith(
      expect.objectContaining({
        from: '2026-11-05T11:00:00.000+05:30',
        to: '2026-11-05T13:00:00.000+05:30',
      }),
      expect.anything(),
    );
  });
});
