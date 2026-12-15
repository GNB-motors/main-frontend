import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import FuelRiskTab from './FuelRiskTab.jsx';
import { listHotspots, getDrainMap } from '../../services/HotspotService.js';
import { getInbox } from '../../services/AlertInboxService.js';

vi.mock('@react-google-maps/api', () => ({
  useLoadScript: () => ({ isLoaded: false, loadError: null }),
  GoogleMap: ({ children }) => <div data-testid="google-map">{children}</div>,
  MarkerF: () => null,
  CircleF: () => null,
}));

vi.mock('../../services/HotspotService.js', () => ({
  listHotspots: vi.fn(),
  getDrainMap: vi.fn(),
  getHotspotIncidents: vi.fn().mockResolvedValue({
    hotspotId: 'h',
    shared: false,
    windowDays: 90,
    incidentCount: 0,
    otherFleets: 0,
    items: [],
  }),
  provenanceOf: (h) => (h?.orgId ? 'own-manual' : 'network'),
}));

vi.mock('../../services/AlertInboxService.js', () => ({
  getInbox: vi.fn(),
}));

vi.mock('./InstancesTab', () => ({
  default: ({ kind }) => <div data-testid="instances-tab">Instances Log: {kind}</div>,
}));

vi.mock('../PlaceHub/page/useHtmlDark.js', () => ({
  default: () => false,
}));

describe('FuelRiskTab', () => {
  it('opens a Digest fuel link on parked drops rather than current hotspots', async () => {
    render(
      <MemoryRouter initialEntries={['/intelligence?tab=fuel&fuelView=drain']}>
        <FuelRiskTab from="2026-11-04" to="2026-11-04" />
      </MemoryRouter>,
    );
    expect(
      await within(screen.getByRole('group', { name: 'Fuel map layers' })).findByRole('button', {
        name: /^Parked drops/,
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
  beforeEach(() => {
    vi.clearAllMocks();
    listHotspots.mockResolvedValue([
      {
        _id: 'h1',
        name: 'NH16 lay-by',
        centerLat: 22.4,
        centerLng: 88.1,
        radiusM: 500,
        incidentCount: 3,
        active: true,
        orgId: 'org1',
      },
    ]);
    getDrainMap.mockResolvedValue({
      buckets: [
        {
          cell: 'c1',
          centerLat: 22.4,
          centerLng: 88.1,
          count: 2,
          totalLitres: 80,
          estimatedInr: 7200,
          vehicles: ['WB11G0962'],
        },
      ],
      disclaimer: 'Drain map shows estimated drops.',
    });
    getInbox.mockResolvedValue({
      items: [
        { id: 'fuel-open', status: 'OPEN', condition: 'LEVEL_DROP_PARKED' },
        { id: 'fuel-reviewed', status: 'ACKNOWLEDGED', condition: 'FUEL_RISK' },
        { id: 'other-open', status: 'OPEN', condition: 'DOCUMENT_EXPIRY' },
      ],
    });
  });

  it('renders hotspots, KPIs, and navigates to the hotspot OSM map page on select', async () => {
    render(
      <MemoryRouter initialEntries={['/fuel-checks']}>
        <Routes>
          <Route
            path="/fuel-checks"
            element={<FuelRiskTab from="2026-10-30T00:00:00Z" to="2026-11-06T00:00:00Z" />}
          />
          <Route
            path="/fuel-checks/hotspot/:hotspotId"
            element={<div data-testid="hotspot-osm-page">Hotspot OSM Page</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('NH16 lay-by')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Fuel source comparison' })).toHaveTextContent(
      'Alert Inbox currently has 1 open fuel reports',
    );
    expect(screen.getByRole('region', { name: 'Fuel source comparison' })).toHaveTextContent(
      'Mapped drops count events in the selected period',
    );
    expect(screen.getByRole('link', { name: 'Open fuel reports' })).toHaveAttribute(
      'href',
      '/alert-inbox?inboxTopic=fuel',
    );

    fireEvent.click(screen.getByText('NH16 lay-by'));
    expect(await screen.findByTestId('hotspot-osm-page')).toBeInTheDocument();
  });

  it('retries the inbox comparison count without reloading the mapped event data', async () => {
    getInbox.mockRejectedValueOnce(new Error('Inbox unavailable')).mockResolvedValueOnce({
      items: [{ id: 'fuel-open', status: 'OPEN', condition: 'FUEL_RISK' }],
    });
    render(
      <MemoryRouter>
        <FuelRiskTab from="2026-10-30" to="2026-11-06" />
      </MemoryRouter>,
    );

    const comparison = await screen.findByRole('region', { name: 'Fuel source comparison' });
    // The region paints while the inbox call is still loading; wait for the failure to land.
    await waitFor(() =>
      expect(comparison).toHaveTextContent('Open fuel-report count is unavailable.'),
    );
    fireEvent.click(within(comparison).getByRole('button', { name: 'Retry inbox count' }));

    expect(await screen.findByText(/currently has 1 open fuel reports/)).toBeInTheDocument();
    expect(getInbox).toHaveBeenCalledTimes(2);
    expect(getDrainMap).toHaveBeenCalledTimes(1);
  });

  it('navigates to the hotspot OSM page when URL includes hotspot search param', async () => {
    render(
      <MemoryRouter initialEntries={['/intelligence?tab=fuel&hotspot=h1']}>
        <Routes>
          <Route path="/intelligence" element={<FuelRiskTab />} />
          <Route
            path="/fuel-checks/hotspot/:hotspotId"
            element={<div data-testid="hotspot-osm-page">Hotspot OSM Page</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('hotspot-osm-page')).toBeInTheDocument();
  });

  it('switches between hotspots and drain map', async () => {
    render(
      <MemoryRouter>
        <FuelRiskTab />
      </MemoryRouter>,
    );

    expect(await screen.findByText('NH16 lay-by')).toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Fuel map layers' })).getByRole('button', {
        name: /Parked drops/,
      }),
    );
    expect(await screen.findByText(/Drain map shows estimated drops/)).toBeInTheDocument();
    expect(screen.getByText(/80 L · 2 events/)).toBeInTheDocument();
  });

  it('switches to the fuel drops log', async () => {
    render(
      <MemoryRouter>
        <FuelRiskTab />
      </MemoryRouter>,
    );

    expect(await screen.findByText('NH16 lay-by')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Unexplained fuel drops log/ }));
    expect(await screen.findByTestId('instances-tab')).toHaveTextContent(
      'Instances Log: fuel_unexplained',
    );
  });

  it('displays error feedback when hotspots fail to load', async () => {
    listHotspots.mockRejectedValue(new Error('Hotspots fetch failed'));
    render(
      <MemoryRouter>
        <FuelRiskTab />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Couldn't load this/)).toBeInTheDocument();
  });
});
