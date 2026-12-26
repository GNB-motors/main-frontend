import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useSearchParams } from 'react-router-dom';
import DeviationView from './DeviationView.jsx';
import RouteHubService from '../../../services/RouteHubService';

vi.mock('../../../services/RouteHubService', () => ({
  default: {
    getDeviationEvents: vi.fn(),
    getDeviationEvent: vi.fn(),
    reviewDeviationEvent: vi.fn(),
  },
}));
vi.mock('./deviation/DeviationDetail.jsx', () => ({
  default: ({ row, onReview, reviewBusy }) => (
    <div data-testid="selected-deviation">
      {row?._id}
      <button disabled={reviewBusy} onClick={() => onReview({ status: 'REVIEWED' })}>
        Review selected
      </button>
    </div>
  ),
}));

const row = (id, corridorLabel = 'Other corridor') => ({
  _id: id,
  registrationNumber: 'WB25R9540',
  corridorLabel,
  startedAt: '2026-11-09T00:00:00Z',
  status: 'OPEN',
  estimatedExtraCostInr: null,
});
const response = (records, total, extra = {}) => ({
  records,
  summary: {
    total,
    open: total,
    openCostInr: 900,
    openCostCount: 2,
    byLeg: { LADEN: 0, RETURN: 0, NONE: total },
    ...extra,
  },
  totalPages: Math.ceil(total / 100),
});
const kpi = (label) => screen.getByText(label).closest('.kpi').querySelector('.kpi-val');
const setBadge = vi.fn();
/** The page around the view: it owns the URL and hands the view its params. */
function Host(props) {
  const [params] = useSearchParams();
  const { search } = useLocation();
  return (
    <>
      <output data-testid="url">{search}</output>
      <DeviationView params={params} toast={vi.fn()} setBadge={setBadge} {...props} />
    </>
  );
}
const mount = (query = '', props = {}) =>
  render(
    <MemoryRouter initialEntries={[`/page${query}`]}>
      <Host {...props} />
    </MemoryRouter>,
  );
const url = () => new URLSearchParams(screen.getByTestId('url').textContent);

beforeEach(() => {
  vi.clearAllMocks();
  RouteHubService.getDeviationEvent.mockResolvedValue({});
  RouteHubService.getDeviationEvents.mockImplementation(async ({ q, page }) => {
    if (q === 'Patna') return response([row('patna', 'Patna corridor')], 3);
    if (q === '25r') return response([row('partial')], 1);
    return response([row(`all-${page}`)], 142);
  });
});

it('searches the server, resets pagination, and uses the matching summary and rows', async () => {
  mount();
  await screen.findByText(/Page 1 of 2 · 142 detours/);
  expect(kpi('Est. detour cost')).toHaveTextContent('₹900');
  fireEvent.click(screen.getByRole('button', { name: 'Older' }));
  await screen.findByText(/Page 2 of 2 · 142 detours/);
  setBadge.mockClear();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search vehicle number or place' }), {
    target: { value: 'Patna' },
  });
  await waitFor(() =>
    expect(RouteHubService.getDeviationEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'Patna', page: 1 }),
      expect.any(AbortSignal),
    ),
  );
  expect(await screen.findByText('Patna corridor')).toBeInTheDocument();
  expect(kpi('Detours')).toHaveTextContent('3');
  expect(screen.queryByText(/142 detours/)).not.toBeInTheDocument();
  expect(setBadge).not.toHaveBeenCalled();

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '25r' } });
  await waitFor(() =>
    expect(RouteHubService.getDeviationEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: '25r', page: 1 }),
      expect.any(AbortSignal),
    ),
  );
  await waitFor(() => expect(kpi('Detours')).toHaveTextContent('1'));
});

it('distinguishes a known zero estimate from a missing estimate using the full summary', async () => {
  RouteHubService.getDeviationEvents.mockResolvedValue(
    response([row('unknown-on-page')], 1, { openCostInr: 0, openCostCount: 1 }),
  );
  mount();
  await waitFor(() => expect(kpi('Est. detour cost')).toHaveTextContent('₹0'));
  RouteHubService.getDeviationEvents.mockResolvedValue(
    response([], 0, { openCostInr: 0, openCostCount: 0 }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(kpi('Est. detour cost')).toHaveTextContent('—'));
});

it('fetches an off-page deep link directly and reviews only that event', async () => {
  const requested = row('older-event');
  RouteHubService.getDeviationEvent.mockResolvedValue({ event: requested });
  mount('?d=older-event');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Review selected' })).not.toBeDisabled(),
  );
  expect(RouteHubService.getDeviationEvent).toHaveBeenCalledWith(
    'older-event',
    expect.any(AbortSignal),
  );
  expect(RouteHubService.getDeviationEvent).not.toHaveBeenCalledWith('all-1', expect.anything());
  fireEvent.click(screen.getByRole('button', { name: 'Review selected' }));
  await waitFor(() =>
    expect(RouteHubService.reviewDeviationEvent).toHaveBeenCalledWith(
      { id: 'older-event', status: 'REVIEWED' },
      expect.anything(),
    ),
  );
});

it('keeps review disabled when the requested event cannot be read', async () => {
  RouteHubService.getDeviationEvent.mockRejectedValue({ status: 404 });
  mount('?d=missing-event');
  await screen.findByText('Other corridor');
  expect(screen.getByRole('button', { name: 'Review selected' })).toBeDisabled();
  expect(RouteHubService.reviewDeviationEvent).not.toHaveBeenCalled();
});

it('keeps the selected detour in the URL, so a refresh or a shared link opens the same one', async () => {
  RouteHubService.getDeviationEvents.mockResolvedValue(
    response([row('first', 'First corridor'), row('second', 'Second corridor')], 2),
  );
  mount('?tab=deviation');
  fireEvent.click(
    (await screen.findByText('Second corridor')).closest('.dev-group').querySelector('.dev-row'),
  );
  expect(url().get('d')).toBe('second');
  expect(url().get('tab')).toBe('deviation');
  expect(screen.getByTestId('selected-deviation')).toHaveTextContent('second');

  // A new filter is a new list: the old pick goes, the first row takes over.
  // The filter chip stands above the list, whose rows carry the same words.
  fireEvent.click(screen.getAllByRole('button', { name: /Please review/ })[0]);
  await waitFor(() => expect(url().get('d')).toBeNull());
  expect(screen.getByTestId('selected-deviation')).toHaveTextContent('first');
});

it('inside a page with its own filters it follows them, and drops a detour they leave out', async () => {
  RouteHubService.getDeviationEvents.mockResolvedValue(response([row('here')], 1));
  mount('?d=other-truck', {
    scope: { vehicle: 'WB25R9540', driver: 'd1', from: '2026-12-19', to: '2026-12-25' },
  });
  await waitFor(() => expect(screen.getByTestId('selected-deviation')).toHaveTextContent('here'));
  expect(RouteHubService.getDeviationEvents).toHaveBeenCalledWith(
    expect.objectContaining({
      vehicle: 'WB25R9540',
      driver: 'd1',
      q: undefined,
      from: expect.stringContaining('2026-12-1'),
    }),
    expect.any(AbortSignal),
  );
  // One period and one truck on screen: the view adds no second set.
  expect(screen.queryByLabelText('From date')).not.toBeInTheDocument();
  expect(screen.getByRole('searchbox', { name: 'Search a place' })).toHaveValue('');
});

it('reads the other detours of the trip over the trip’s own dates, however old it is', async () => {
  const onTrip = { ...row('old'), trip: { autoTripId: 't1', leg: 'LADEN' } };
  const track = { from: '2026-10-01T00:00:00Z', to: '2026-10-04T00:00:00Z', points: [] };
  RouteHubService.getDeviationEvents.mockResolvedValue(response([onTrip], 1));
  RouteHubService.getDeviationEvent.mockResolvedValue({ event: onTrip, track });
  mount();
  await waitFor(() =>
    expect(RouteHubService.getDeviationEvents).toHaveBeenCalledWith(
      { autoTripId: 't1', from: track.from, to: track.to, limit: 100 },
      expect.any(AbortSignal),
    ),
  );
});

it('the chart keeps the detail card, so picking a bar shows its route', async () => {
  mount();
  await screen.findByText(/Page 1 of 2/);
  fireEvent.click(screen.getByRole('button', { name: /chart/i }));
  expect(await screen.findByTestId('selected-deviation')).toHaveTextContent('all-1');
});

it('the chart says the same time away as the list: from leaving the route to being back on it', async () => {
  const timed = {
    ...row('timed'),
    durationMin: 44,
    extraKmEstimate: 15.7,
    geometry: {
      exitPoint: { at: '2026-12-24T15:48:00Z' },
      rejoinPoint: { at: '2026-12-24T16:44:00Z' },
    },
  };
  RouteHubService.getDeviationEvents.mockResolvedValue(response([timed], 1));
  mount();
  expect((await screen.findAllByText(/56 min/)).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: /chart/i }));
  expect(await screen.findByText(/Time away/)).toHaveTextContent('56 min');
});
