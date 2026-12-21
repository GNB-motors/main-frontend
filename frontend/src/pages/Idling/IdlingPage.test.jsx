import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { getPeriod, getLive } = vi.hoisted(() => ({ getPeriod: vi.fn(), getLive: vi.fn() }));

vi.mock('@/hooks/usePageLayout', () => ({ useFullPageLayout: () => {} }));
vi.mock('../IdlingConsole/IdlingConsoleService.js', () => ({
  default: { getPeriod, getLive },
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
  });
  afterEach(cleanup);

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
});
