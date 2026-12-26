import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { getPeriod, getLive, resolvePlace } = vi.hoisted(() => ({
  getPeriod: vi.fn(),
  getLive: vi.fn(),
  resolvePlace: vi.fn(),
}));

vi.mock('@/hooks/usePageLayout', () => ({ useFullPageLayout: () => {} }));
vi.mock('../IdlingConsole/IdlingConsoleService.js', () => ({
  default: { getPeriod, getLive },
}));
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

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/idling']}>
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
    getLive.mockResolvedValue([]);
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
    expect(screen.getByText('Estimated idle cost')).toBeInTheDocument();
    expect(screen.getByText('Idling spots')).toBeInTheDocument();
    expect(screen.getByText('Trucks idling')).toBeInTheDocument();
    expect(screen.getAllByText('Excess idle time').length).toBeGreaterThan(0);
    // Two trucks idled, grouped into one spot.
    expect(screen.getByText('1 spot')).toBeInTheDocument();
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
    expect(screen.getByText(/Potential cost: ₹180/)).toBeInTheDocument();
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
        { ...EVENTS[1], durationMin: 60, legitimacy: 'legit', rupees: 100 },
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
    expect(await screen.findByText('50% excess · 50% normal')).toBeInTheDocument();
    expect(screen.getByText('50% excess')).toBeInTheDocument();
    expect(screen.queryByText(/100% normal/)).toBeNull();
    expect(
      within(screen.getByRole('row', { name: /Mixed spot/ })).getByText('Unpriced'),
    ).toBeInTheDocument();
  });

  it('sorts excess waste by money and the distribution by duration share', async () => {
    getPeriod.mockResolvedValueOnce({
      data: [
        { ...EVENTS[0], lat: 22, lng: 88, durationMin: 60, rupees: 1000 },
        { ...EVENTS[0], lat: 22, lng: 88, durationMin: 1140, legitimacy: 'legit', rupees: 0 },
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
    // The default descending sort cycles through none, then ascending.
    fireEvent.click(screen.getByRole('button', { name: 'Excess waste' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excess waste' }));
    expect(rows()[0]).toHaveTextContent('Cheap newer');
    expect(rows()[1]).toHaveTextContent('Expensive older');
    fireEvent.click(screen.getByRole('button', { name: 'Excess · normal' }));
    expect(rows()[0]).toHaveTextContent('Expensive older');
    expect(rows()[0]).toHaveTextContent('5% excess');
    fireEvent.click(screen.getByRole('button', { name: 'Excess · normal' }));
    expect(rows()[0]).toHaveTextContent('Cheap newer');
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

  it('resolves unnamed spots, skips named and invalid coordinates, and ignores UNMAPPED', async () => {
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
      totals: { hours: 2.75, excessRupees: 175, spots: 5, trucks: 3, events: 6 },
      meta: { complete: true },
    });

    renderPage();
    expect(await screen.findByText('150 m from Hotel Blue Moon')).toBeInTheDocument();
    expect(screen.getByText('Panagarh')).toBeInTheDocument();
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
});
