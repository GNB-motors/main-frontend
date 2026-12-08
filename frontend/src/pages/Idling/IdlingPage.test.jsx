import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { getHistory, getLive } = vi.hoisted(() => ({ getHistory: vi.fn(), getLive: vi.fn() }));

vi.mock('@/hooks/usePageLayout', () => ({ useFullPageLayout: () => {} }));
vi.mock('../IdlingConsole/IdlingConsoleService.js', () => ({
  default: { getHistory, getLive },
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
    getHistory.mockResolvedValue({ data: EVENTS, meta: { totalPages: 1 } });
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
    expect(screen.getByText('Fuel wasted')).toBeInTheDocument();
    expect(screen.getByText('Idling spots')).toBeInTheDocument();
    expect(screen.getByText('Trucks idling')).toBeInTheDocument();
    expect(screen.getAllByText('Idle time').length).toBeGreaterThan(0);
    // Two trucks idled, grouped into one spot.
    expect(screen.getByText('1 spot')).toBeInTheDocument();
  });

  it('routes to the spot detail on row click', async () => {
    renderPage();
    const cell = await screen.findByText('Unnamed area');
    fireEvent.click(cell);
    expect(await screen.findByText(/spot route/)).toBeInTheDocument();
  });
});
