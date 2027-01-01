import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import TrackRouteDetailPanel from './TrackRouteDetailPanel.jsx';
import PlaceIntelligenceService from '../PlaceHub/intelligence/PlaceIntelligenceService.js';

vi.mock('../PlaceHub/intelligence/PlaceIntelligenceService.js', () => ({
  default: { getLeg: vi.fn(), getDeliveryLeg: vi.fn() },
}));
const leg = {
  _id: 'learned-leg',
  title: 'Plant → Depot',
  traversals: 8,
  stats: { km: { p50: 20 }, minutes: { p50: 45 } },
};

describe('learned route detail', () => {
  it('loads the learned-leg API and renders recent runs in the sidebar', async () => {
    PlaceIntelligenceService.getLeg.mockResolvedValue({
      ...leg,
      path: { source: 'DRIVEN', km: 20 },
      traversals: [
        { registrationNumber: 'WB11TEST', departedAt: '2026-11-05T10:00:00Z', km: 21, minutes: 46 },
      ],
    });
    const close = vi.fn();
    render(<TrackRouteDetailPanel docked id={leg._id} leg={leg} onClose={close} />);
    expect(await screen.findByText('WB11TEST')).toBeInTheDocument();
    expect(PlaceIntelligenceService.getLeg).toHaveBeenCalledWith('learned-leg', {
      signal: expect.any(AbortSignal),
    });
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('20 km mapped road distance')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveClass('lt-route-detail');
    fireEvent.click(screen.getByRole('button', { name: 'All routes' }));
    expect(close).toHaveBeenCalled();
  });
  it('keeps the route summary and permits retry when detail fails', async () => {
    PlaceIntelligenceService.getLeg
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ...leg, traversals: [] });
    render(<TrackRouteDetailPanel docked id={leg._id} leg={leg} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load route details');
    expect(screen.getByRole('heading', { name: 'Plant' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Depot' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry route details' }));
    expect(await screen.findByText('No recent runs recorded.')).toBeInTheDocument();
  });
  const manyRuns = (n) =>
    Array.from({ length: n }, (_, i) => ({
      tourId: `run-${i}`,
      registrationNumber: `WB01ZZ${String(i).padStart(4, '0')}`,
      departedAt: new Date(Date.UTC(2026, 0, 1, i)).toISOString(),
      km: 20,
      minutes: 50,
    }));

  it('opens every run in two clicks and says how many are left', async () => {
    PlaceIntelligenceService.getLeg.mockResolvedValue({
      ...leg,
      count: 135,
      traversals: manyRuns(135),
    });
    const { container } = render(<TrackRouteDetailPanel docked id={leg._id} leg={leg} />);
    const rows = () => container.querySelectorAll('.lt-route-run-cards > li').length;
    fireEvent.click(await screen.findByRole('button', { name: 'Show 10 more (5 of 135)' }));
    expect(rows()).toBe(15);
    expect(screen.getByRole('button', { name: 'Show 10 more (15 of 135)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show all 135' }));
    expect(rows()).toBe(135);
    expect(screen.queryByRole('button', { name: /Show/ })).not.toBeInTheDocument();
  });

  it('says when only the latest runs of a busy route are kept', async () => {
    PlaceIntelligenceService.getLeg.mockResolvedValue({
      ...leg,
      count: 350,
      traversals: manyRuns(200),
    });
    render(<TrackRouteDetailPanel docked id={leg._id} leg={leg} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show all 200' }));
    expect(screen.getByText(/Only the latest 200 of 350 are kept here/)).toBeInTheDocument();
  });
});

it('loads a delivery ID through the delivery API and links its trips and SAP workspace', async () => {
  vi.clearAllMocks();
  PlaceIntelligenceService.getDeliveryLeg.mockResolvedValue({
    _id: 'delivery1',
    fromName: 'Factory',
    toName: 'Customer',
    n: 12,
    km: { p50: 123 },
    sap: { sapKm: 120, basis: 'ONE_WAY' },
    samples: [{ autoTripId: 'trip1', registrationNumber: 'WBTEST', km: 123 }],
  });
  render(
    <MemoryRouter>
      <TrackRouteDetailPanel
        docked
        showSap
        kind="delivery"
        id="delivery1"
        leg={{ ...leg, _id: 'delivery1', n: 12, title: 'Factory → Customer' }}
      />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('link', { name: 'WBTEST' })).toHaveAttribute(
    'href',
    '/auto-trips/trip1',
  );
  expect(PlaceIntelligenceService.getDeliveryLeg).toHaveBeenCalledWith('delivery1', {
    signal: expect.any(AbortSignal),
  });
  expect(PlaceIntelligenceService.getLeg).not.toHaveBeenCalled();
  expect(screen.getByRole('link', { name: 'Manage agreed distance' })).toHaveAttribute(
    'href',
    '/place-hub?tab=routes&routeView=deliveries&delivery=delivery1',
  );
  expect(screen.getByText('120 km')).toBeInTheDocument();
  expect(screen.getByText('One way')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Customer-agreed distance' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Fit route/ })).not.toBeInTheDocument();
});
