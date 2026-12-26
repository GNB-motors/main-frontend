import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { idleCellKey } from '../PlaceHub/model/idleSpots.js';

const { getPeriod, getLive } = vi.hoisted(() => ({ getPeriod: vi.fn(), getLive: vi.fn() }));

vi.mock('@/hooks/usePageLayout', () => ({ useFullPageLayout: () => {} }));
vi.mock('../IdlingConsole/IdlingConsoleService.js', () => ({
  default: { getPeriod, getLive },
}));
// The map pulls in Google Maps; stub it to a marker-count probe.
vi.mock('../PlaceHub/map/PlacePreviewMap.jsx', () => ({
  default: ({ points }) => <div data-testid="map">map points: {points.length}</div>,
}));

import IdlingSpotPage from './IdlingSpotPage';

const EVENTS = [
  {
    _id: 'e1',
    lat: 22.57,
    lng: 88.36,
    durationMin: 45,
    consumptionBasis: 'PEER_RATE',
    fuelPricing: {
      locationSource: 'REGISTRATION_PLATE',
      regionCode: 'WB',
      priceDate: '2026-12-01',
      inrPerL: 90,
    },
    rupees: 50,
    legitimacy: 'excess',
    zoneName: 'NH-19 shoulder',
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
    legitimacy: 'refuel',
    zoneName: 'NH-19 shoulder',
    registrationNumber: 'WB11B2222',
    startAt: '2026-12-02T04:00:00Z',
    endAt: '2026-12-02T04:30:00Z',
  },
];

const SPOT_ID = idleCellKey(22.57, 88.36);

function renderDetail(spotId = SPOT_ID) {
  return render(
    <MemoryRouter initialEntries={[`/idling/spot/${encodeURIComponent(spotId)}`]}>
      <Routes>
        <Route path="/idling/spot/:spotId" element={<IdlingSpotPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IdlingSpotPage', () => {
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
  });
  afterEach(cleanup);

  it('shows the map, stats and the member events with timestamps', async () => {
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'NH-19 shoulder' })).toBeInTheDocument();
    // Map gets the spot centre plus both event points.
    expect(screen.getByTestId('map')).toHaveTextContent('map points: 3');
    // Both member events are listed, with their vehicles and class badges.
    // (The reg also appears as a truck chip, so there are two matches.)
    expect(screen.getAllByText('WB11A1111').length).toBeGreaterThan(0);
    expect(screen.getAllByText('WB11B2222').length).toBeGreaterThan(0);
    expect(screen.getByText('Excess')).toBeInTheDocument();
    expect(screen.getByText('Refuel')).toBeInTheDocument();
    expect(screen.getByText('Idle events (2)')).toBeInTheDocument();
    expect(
      screen.queryByText(/Registration state|Matching-truck estimate|Own-rate estimate/),
    ).toBeNull();
  });

  it('opens a merged site from an old cell link, under the one name', async () => {
    getPeriod.mockResolvedValue({
      data: [
        { ...EVENTS[0], spotId: 'site:1', placeName: 'AMBUJA PLANT', zoneName: null },
        { ...EVENTS[1], spotId: 'site:1', lat: 22.58, legitimacy: 'short', zoneName: null },
        { ...EVENTS[1], _id: 'e3', spotId: 'idle:1:1', placeName: 'Elsewhere' },
      ],
      spots: [
        {
          id: 'site:1',
          placeName: 'AMBUJA PLANT',
          cellIds: [SPOT_ID, 'idle:9032:35344'],
          lat: 22.575,
          lng: 88.36,
          hours: 0.75,
          excessRupees: 50,
          excessShare: 0.55,
          events: 2,
          trucks: ['WB11A1111'],
          zoneNames: [],
          shortHours: 0.5,
          shortEvents: 1,
          shortRupees: 40,
        },
      ],
      totals: {},
      meta: { idleThresholdMin: 35 },
    });
    renderDetail(SPOT_ID);
    expect(await screen.findByRole('heading', { name: 'AMBUJA PLANT' })).toBeInTheDocument();
    expect(screen.getByText('Idle events (2)')).toBeInTheDocument();
    // The page title and the Place column of both events.
    expect(screen.getAllByText('AMBUJA PLANT')).toHaveLength(3);
    expect(screen.getByText('Short')).toBeInTheDocument();
    expect(
      screen.getByText(/Short stops \(under 35 min\): .* in 1 stop · ₹40/),
    ).toBeInTheDocument();
  });

  it('says so when the spot is not in the current period', async () => {
    getPeriod.mockResolvedValue({ data: [], spots: [], totals: {}, meta: { complete: true } });
    renderDetail();
    await waitFor(() => expect(screen.getByText(/not in the selected period/)).toBeInTheDocument());
  });
});
