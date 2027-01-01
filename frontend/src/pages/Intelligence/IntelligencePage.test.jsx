import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';

// Navigation is exercised here; each tab's API and contents have dedicated tests.
vi.mock('./ReportCardsTab', () => ({ default: ({ headerControl }) => <div>{headerControl}</div> }));
vi.mock('./IdlingTab', () => ({ default: () => <div>Idling view</div> }));
vi.mock('./OverspeedTab', () => ({ default: () => <div>Overspeed view</div> }));
vi.mock('./FuelRiskTab', () => ({ default: () => <div>Fuel checks view</div> }));
vi.mock('@/pages/Trip/services/TripService', () => ({
  default: {
    getDrivers: vi.fn().mockResolvedValue({ data: [] }),
    getVehicles: vi.fn().mockResolvedValue({ data: [] }),
  },
}));

vi.mock('./IntelligenceService', () => ({
  default: {
    getSummary: vi.fn(),
    getViews: vi.fn(),
    getIssues: vi.fn(),
    getHome: vi.fn(),
    getReportCards: vi.fn(),
    getInstances: vi.fn(),
    getMileage: vi.fn(),
    getAutoTrips: vi.fn(),
    getTripsHistory: vi.fn(),
    getPlaceQuestions: vi.fn(),
  },
}));

import IntelligenceService from './IntelligenceService';
import IntelligencePage from './IntelligencePage';
import MileageDefRedirect from '@/components/routes/MileageDefRedirect';

const summary = {
  period: { from: '2026-10-27T18:30:00Z', to: '2026-11-02T18:30:00Z' },
  fleet: {
    trucks: 124,
    reporting: 122,
    silent: 1,
    neverReported: 1,
    disconnected: 0,
    quiet: [
      { registrationNumber: 'WB11F4562', lastDataAt: '2026-10-30T19:19:55Z' },
      { registrationNumber: 'WB11E5562', lastDataAt: null },
    ],
  },
  runs: {
    loadedKm: 42180,
    emptyKm: 8420,
    repositionKm: 12600,
    loadedTrips: 268,
    plantToPlant: 966,
    emptySharePct: 13.3,
    why: { text: 'Plants work like warehouses.' },
  },
  tiles: [
    {
      key: 'idling',
      label: 'Idling',
      value: '112 h',
      severity: 'watch',
      why: { text: 'Engine on, not moving.' },
      link: { label: 'See the idles', to: '/intelligence?tab=idling' },
    },
  ],
};

const noIssues = { items: [], total: 0, counts: { good: 0, info: 0, watch: 0, act: 0 } };

const home = {
  orgId: 'org-1',
  asOf: '2026-11-02T18:30:00Z',
  recentDays: 7,
  groups: [
    {
      question: 'Fuel honesty',
      features: [
        {
          id: 'fuel-siphon',
          name: 'Fuel siphon watch',
          ownerQuestion: 'Fuel honesty',
          routes: ['/api/hotspots?kind=fuel'],
          flagKey: null,
          flagState: null,
          flagOn: null,
          job: null,
          visible: true,
          reasonHidden: null,
          coverage: { have: 12, total: 340, text: '12 of 340 rows are from the last 7 days' },
          asOf: '2026-11-02T10:00:00Z',
        },
        {
          id: 'fuel-bills',
          name: 'Fuel bills',
          ownerQuestion: 'Fuel honesty',
          routes: [],
          flagKey: 'fuelBills',
          flagState: 'missing',
          flagOn: false,
          job: 'fuel-bills',
          visible: true,
          reasonHidden: 'the fuel-bills job has never run',
          coverage: { have: null, total: null, text: 'the count did not finish' },
          asOf: null,
        },
      ],
    },
  ],
  features: [],
};

const withIssues = {
  items: [
    {
      id: 'iss-81',
      kind: 'ACCOUNT_DISCONNECTED',
      severity: 'act',
      title: 'FleetEdge account stopped sending data',
      detail: 'No report from 4 trucks.',
      advice: 'Re-link the account.',
      firstSeenAt: '2026-11-01T09:00:00Z',
      lastSeenAt: '2026-11-02T18:30:00Z',
      occurrences: 1,
      evidence: [],
      action: null,
    },
  ],
  total: 1,
  counts: { good: 0, info: 0, watch: 0, act: 1 },
};

function LocationDisplay() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <span data-testid="location">{`${location.pathname}${location.search}`}</span>
      <button type="button" onClick={() => navigate(-1)}>
        Go back
      </button>
    </>
  );
}

function renderPage(entry = '/intelligence') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <LocationDisplay />
      <Routes>
        <Route path="/intelligence" element={<IntelligencePage />} />
        <Route path="/mileage-def" element={<MileageDefRedirect />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IntelligencePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    IntelligenceService.getSummary.mockResolvedValue(summary);
    IntelligenceService.getViews.mockResolvedValue({ hidden: [], driverScores: false });
    IntelligenceService.getIssues.mockResolvedValue(noIssues);
    IntelligenceService.getHome.mockResolvedValue(home);
    IntelligenceService.getReportCards.mockResolvedValue({ items: [] });
    IntelligenceService.getInstances.mockResolvedValue({ summary: null, items: [], total: 0 });
    IntelligenceService.getMileage.mockResolvedValue({ items: [] });
    IntelligenceService.getAutoTrips.mockResolvedValue({ items: [] });
    IntelligenceService.getTripsHistory.mockResolvedValue({ items: [], countsByPlace: [] });
    IntelligenceService.getPlaceQuestions.mockResolvedValue({ items: [], total: 0 });
  });

  it('shows the title, the sections, and every tab inside its section', async () => {
    renderPage('/intelligence?tab=issues');

    expect(screen.getByText('Intelligence')).toBeInTheDocument();
    expect(
      screen.getByText(/What your trucks and drivers did, and what needs you/),
    ).toBeInTheDocument();
    const sections = {
      'Needs attention': [],
      Trucks: ['Truck scorecards', 'Truck measurements', 'Driving DNA'],
      Drivers: ['Driver records', 'Driver measurements', 'Leaderboards'],
      Driving: ['Overspeed', 'Cruise & gears', 'Detours', 'Mileage & DEF'],
      'Trips & data': ['Loaded & empty runs', 'Places', 'What we know'],
    };
    for (const [section, tabs] of Object.entries(sections)) {
      fireEvent.click(await screen.findByRole('tab', { name: section }));
      for (const label of tabs) {
        expect(await screen.findByRole('tab', { name: label })).toBeInTheDocument();
      }
    }
    fireEvent.click(screen.getByRole('tab', { name: 'Driving' }));
    fireEvent.click(await screen.findByRole('tab', { name: 'Mileage & DEF' }));
    expect(await screen.findByRole('tabpanel', { name: 'Mileage & DEF' })).toBeInTheDocument();
    await waitFor(() => expect(IntelligenceService.getMileage).toHaveBeenCalled());
  });

  it('opens the former Mileage & DEF URL inside Intelligence with its truck and dates', async () => {
    renderPage('/mileage-def?vehicle=WB11G0762&from=2026-11-23&to=2026-11-24');

    expect(await screen.findByRole('tabpanel', { name: 'Mileage & DEF' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Driving' })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() =>
      expect(IntelligenceService.getMileage).toHaveBeenCalledWith(
        expect.objectContaining({ vehicle: 'WB11G0762', from: '2026-11-23', to: '2026-11-24' }),
      ),
    );
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/intelligence?vehicle=WB11G0762&from=2026-11-23&to=2026-11-24&tab=mileage',
    );
  });

  it('shows three numbers above the first view, and asks for no driving totals there', async () => {
    IntelligenceService.getIssues.mockResolvedValue(withIssues);
    renderPage('/intelligence?tab=issues');

    const glance = await screen.findByRole('region', { name: 'This period at a glance' });
    await waitFor(() => expect(glance).toHaveTextContent('Needs you1'));
    expect(glance).toHaveTextContent('122of 124');
    expect(glance).toHaveTextContent('1 silent · 1 never sent data');
    expect(within(glance).getAllByText(/^(Needs you|Trucks reporting|To watch)$/)).toHaveLength(3);
    expect(glance).not.toHaveTextContent('Overspeed');
    expect(IntelligenceService.getInstances).not.toHaveBeenCalled();
    // The help waits behind its link.
    expect(screen.getByText('How to use this page').closest('details')).not.toHaveAttribute('open');
  });

  it('shows the driving totals on a driving view', async () => {
    IntelligenceService.getInstances.mockImplementation(({ kind }) =>
      Promise.resolve(
        kind === 'overspeed'
          ? { summary: { count: 7, totalMin: 95 }, items: [], total: 7 }
          : { summary: null, items: [], total: 0 },
      ),
    );
    renderPage('/intelligence?tab=overspeed');
    const glance = await screen.findByRole('region', { name: 'This period at a glance' });
    await waitFor(() => expect(glance).toHaveTextContent('1 h 35 min over the limit'));
    expect(glance).toHaveTextContent('Not available for this period');
  });

  it('leaves out a view the fleet can never fill, and a link to it says why', async () => {
    const why = 'No truck of this fleet sends engine data.';
    IntelligenceService.getViews.mockResolvedValue({
      hidden: [{ id: 'cruise', why }],
      driverScores: false,
    });
    renderPage('/intelligence?tab=cruise');
    expect(await screen.findByText(why)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Cruise & gears' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Detours' }));
    await waitFor(() =>
      expect(screen.queryByRole('tab', { name: 'Cruise & gears' })).not.toBeInTheDocument(),
    );
  });

  it('keeps every view when the API does not say which have data', async () => {
    IntelligenceService.getViews.mockRejectedValue({ status: 404 });
    renderPage('/intelligence?tab=overspeed');
    expect(await screen.findByRole('tab', { name: 'Cruise & gears' })).toBeInTheDocument();
  });

  it('keeps driver-filtered summaries scoped and hides fleet-only issue counts', async () => {
    IntelligenceService.getInstances.mockImplementation(({ kind, driver, from, to }) =>
      Promise.resolve({
        summary: { count: 2, totalMin: 12 },
        items: [],
        total: 2,
        kind,
        driver,
        from,
        to,
      }),
    );
    renderPage('/intelligence?tab=overspeed&driver=driver-7&from=2026-11-01&to=2026-11-07');

    const glance = await screen.findByRole('region', { name: 'This period at a glance' });
    await waitFor(() =>
      expect(IntelligenceService.getInstances).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'overspeed',
          driver: 'driver-7',
          from: '2026-11-01',
          to: '2026-11-07',
        }),
      ),
    );
    // A driving task shows the driving numbers only, under its breadcrumb.
    await waitFor(() => expect(glance).toHaveTextContent('2stretches'));
    expect(glance).toHaveTextContent('Detours2runs');
    expect(glance).not.toHaveTextContent('Needs you');
    expect(glance).not.toHaveTextContent('Trucks reporting');
    expect(
      within(glance)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Intelligence', 'Driving', 'Overspeed']);
    expect(screen.queryByText('112 h')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Issues \d/ })).not.toBeInTheDocument();
  });

  it('does not keep the previous period summary tiles visible while a new period loads', async () => {
    IntelligenceService.getSummary
      .mockResolvedValueOnce(summary)
      .mockImplementationOnce(() => new Promise(() => {}));
    renderPage('/intelligence?tab=issues&from=2026-10-01&to=2026-10-07');

    expect(await screen.findByText('112 h')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Last 30 days' }));

    await waitFor(() => expect(screen.queryByText('112 h')).not.toBeInTheDocument());
  });

  it('uses one affected-subject count across the overview, section, briefing and issue filters', async () => {
    IntelligenceService.getIssues.mockResolvedValue({
      items: [
        { id: 'a', kind: 'NO_DATA', severity: 'act', registrationNumber: 'WB11T0662' },
        { id: 'b', kind: 'WARNING_LAMP', severity: 'act', registrationNumber: 'wb11t0662' },
        { id: 'c', kind: 'GPS_FROZEN', severity: 'watch', registrationNumber: 'WB11T0999' },
        { id: 'd', kind: 'BATTERY', severity: 'watch', registrationNumber: 'wb11t0999' },
      ],
      counts: { act: 175 },
      briefing: { needsYou: 27, highlights: [], watch: 0, vehicles: 27, kinds: 1 },
    });
    renderPage('/intelligence?tab=issues');

    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'This period at a glance' })).toHaveTextContent(
        'Needs you1',
      ),
    );
    expect(screen.getByRole('tab', { name: /Needs attention 1/ })).toBeInTheDocument();
    const briefing = await screen.findByRole('region', { name: 'Issues briefing' });
    expect(within(briefing).getByRole('button', { name: /^Watch/ })).toHaveTextContent('Watch1');
    expect(within(briefing).getByRole('button', { name: /^Needs you/ })).toHaveTextContent(
      'Needs you1',
    );
    const filters = screen.getByRole('group', { name: 'Filter the issues' });
    expect(within(filters).getByRole('button', { name: 'Needs you 1' })).toBeInTheDocument();
    expect(within(filters).getByRole('button', { name: 'Watch 1' })).toBeInTheDocument();
    expect(IntelligenceService.getIssues).toHaveBeenCalledTimes(1);
  });

  it('draws no summary box at all while the summary endpoint is not deployed', async () => {
    IntelligenceService.getSummary.mockRejectedValue(
      Object.assign(new Error('Not found'), { status: 404 }),
    );
    renderPage();
    await waitFor(() => expect(IntelligenceService.getSummary).toHaveBeenCalled());
    await waitFor(() =>
      expect(
        screen.queryByText(/The summary of this period is being built/),
      ).not.toBeInTheDocument(),
    );
  });

  it('shows no "All 0" chips while the issues endpoint is not deployed', async () => {
    IntelligenceService.getIssues.mockRejectedValue(
      Object.assign(new Error('Not found'), { status: 404 }),
    );
    renderPage('/intelligence?tab=issues');
    expect(await screen.findByText(/being built/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filter the issues' })).not.toBeInTheDocument();
  });

  it('opens on the issues when something needs the owner', async () => {
    IntelligenceService.getIssues.mockResolvedValue(withIssues);

    renderPage();

    await waitFor(() =>
      expect(IntelligenceService.getIssues).toHaveBeenCalledWith(
        expect.objectContaining({ from: expect.any(String), to: expect.any(String) }),
      ),
    );
    expect(await screen.findByRole('tab', { name: /Needs attention/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('still opens on Needs attention when nothing needs the owner', async () => {
    renderPage();

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Needs attention/ })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
  });

  it('opens on the tab the URL asks for', async () => {
    renderPage('/intelligence?tab=detours');

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Detours/ })).toHaveAttribute('aria-selected', 'true'),
    );
  });

  it('sends a link to a tab that moved under Fuel Management on, filters kept', async () => {
    renderPage('/intelligence?tab=idling&vehicle=WB11S6162&from=2026-11-23&to=2026-11-23');

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/idling?vehicle=WB11S6162&from=2026-11-23&to=2026-11-23',
      ),
    );
  });

  it('writes the tab into the URL when a tab is clicked', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'Driving' }));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/intelligence?tab=overspeed'),
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Detours' }));

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/intelligence?tab=detours'),
    );
  });

  it('writes the period into the URL when a period is picked', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Last 30 days' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('from='));
  });

  it('goes back to the tab the owner came from', async () => {
    renderPage('/intelligence?tab=overspeed');

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Overspeed' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Trips & data' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('tab=runs'));

    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('tab=overspeed'));
    expect(screen.getByRole('tab', { name: 'Overspeed' })).toHaveAttribute('aria-selected', 'true');
  });

  it('loads the catalogue only inside its separate table tab', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Trips & data' }));
    await screen.findByRole('tab', { name: 'What we know' });
    expect(IntelligenceService.getHome).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: 'What we know' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'What we know' }));
    const section = await screen.findByRole('region', { name: 'What we know' });
    expect(within(section).getByRole('table')).toBeInTheDocument();
    expect(within(section).getByText('Fuel siphon watch')).toBeInTheDocument();
    expect(within(section).getByRole('link', { name: 'Open page →' })).toHaveAttribute(
      'href',
      '/fuel-checks',
    );
    expect(screen.queryByRole('combobox', { name: 'Filter by truck' })).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('tab=coverage');
  });

  it('filters the feature table without hiding unknown counts as zero', async () => {
    renderPage('/intelligence?tab=coverage');
    const section = await screen.findByRole('region', { name: 'What we know' });
    fireEvent.change(within(section).getByRole('searchbox', { name: 'Search features' }), {
      target: { value: 'Fuel bills' },
    });
    const row = within(section).getByText('Fuel bills').closest('tr');
    expect(within(row).getAllByText('—')).toHaveLength(2);
    expect(within(row).getByText('the fuel-bills job has never run')).toBeInTheDocument();
    expect(within(section).queryByText('Fuel siphon watch')).not.toBeInTheDocument();
  });

  it('keeps a missing catalogue endpoint local to its own tab', async () => {
    IntelligenceService.getHome.mockRejectedValue(
      Object.assign(new Error('Not found'), { status: 404 }),
    );
    renderPage('/intelligence?tab=coverage');
    expect(await screen.findByText('Not available yet')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Needs attention/ })).toBeInTheDocument();
  });
});
