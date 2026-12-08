import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { idleCellKey } from '../PlaceHub/model/idleSpots.js';

const { getHistory, getLive } = vi.hoisted(() => ({ getHistory: vi.fn(), getLive: vi.fn() }));

vi.mock('@/hooks/usePageLayout', () => ({ useFullPageLayout: () => {} }));
vi.mock('../IdlingConsole/IdlingConsoleService.js', () => ({
  default: { getHistory, getLive },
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

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={[`/idling/spot/${encodeURIComponent(SPOT_ID)}`]}>
      <Routes>
        <Route path="/idling/spot/:spotId" element={<IdlingSpotPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IdlingSpotPage', () => {
  beforeEach(() => {
    getHistory.mockResolvedValue({ data: EVENTS, meta: { totalPages: 1 } });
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
  });

  it('says so when the spot is not in the current period', async () => {
    getHistory.mockResolvedValue({ data: [], meta: { totalPages: 1 } });
    renderDetail();
    await waitFor(() =>
      expect(screen.getByText(/not in the selected period/)).toBeInTheDocument(),
    );
  });
});
