import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DeviationDetail from './DeviationDetail.jsx';

vi.mock('./DeviationMap.jsx', () => ({ default: () => null }));
vi.mock('./DeviationTimeline.jsx', () => ({ default: () => null }));
vi.mock('./DeviationReview.jsx', () => ({ default: () => null }));

const row = {
  _id: 'e1',
  registrationNumber: 'WB01AB9001',
  status: 'OPEN',
  startedAt: '2026-12-23T10:08:50Z',
  endedAt: '2026-12-23T10:38:50Z',
  durationMin: 30,
  maxOffKm: 4.4,
  extraKmEstimate: 9.72,
  extraKmBasis: 'ROUTE',
  estimatedExtraCostInr: 251.16,
  costBasis: 'TRIP',
  trip: {
    autoTripId: 't1',
    leg: 'RETURN',
    pickupName: 'Plant A',
    dropName: 'Site B',
    hasDrop: true,
  },
};
const detail = {
  event: row,
  detour: {
    exitPoint: { lat: 22.5, lng: 88.3, at: '2026-12-23T10:02:50Z' },
    rejoinPoint: { lat: 22.6, lng: 88.4, at: '2026-12-23T10:43:50Z' },
    path: [{ lat: 22.55, lng: 88.4 }],
  },
  corridor: {
    sampleCount: 6,
    line: [
      { lat: 22.5, lng: 88.3 },
      { lat: 22.6, lng: 88.4 },
    ],
  },
  track: {
    from: '2026-12-21T19:10:36Z',
    to: '2026-12-24T00:00:00Z',
    points: [
      { latitude: 22.4, longitude: 88.2, eventDateTime: '2026-12-21T20:00:00Z' },
      { latitude: 22.5, longitude: 88.3, eventDateTime: '2026-12-23T10:00:00Z' },
    ],
  },
  stopsDuring: [],
};
const mount = (d = detail, r = row) =>
  render(
    <MemoryRouter>
      <DeviationDetail row={r} detail={d} siblings={[]} onSelect={vi.fn()} />
    </MemoryRouter>,
  );
const href = (name) => new URL(screen.getByRole('link', { name }).href);

it('replays the detour itself, from 15 minutes before it left', () => {
  mount();
  const url = href('Replay');
  expect(url.pathname).toBe('/live-tracking');
  expect(url.searchParams.get('v')).toBe('WB01AB9001');
  expect(new Date(url.searchParams.get('from')).toISOString()).toBe('2026-12-23T09:47:50.000Z');
  expect(new Date(url.searchParams.get('at')).toISOString()).toBe('2026-12-23T10:02:50.000Z');
  expect(new Date(url.searchParams.get('to')).toISOString()).toBe('2026-12-23T10:58:50.000Z');
  expect(href('Open trip').pathname).toBe('/auto-trips/t1');
});

it('a detour outside any trip replays at its own time too', () => {
  const loose = { ...row, trip: null };
  mount({ ...detail, event: loose, trip: null }, loose);
  expect(new Date(href('Replay').searchParams.get('at')).toISOString()).toBe(
    '2026-12-23T10:02:50.000Z',
  );
  expect(screen.queryByRole('link', { name: 'Open trip' })).not.toBeInTheDocument();
});

it('says it did not stop only when the stops were checked', () => {
  const { unmount } = mount();
  expect(screen.getByText(/Didn.t stop while off the usual road/)).toBeInTheDocument();
  unmount();
  mount({ ...detail, stopsDuring: null });
  expect(screen.queryByText(/Didn.t stop/)).not.toBeInTheDocument();
  expect(screen.getByText(/Stops not checked/)).toBeInTheDocument();
});

it('names the rate and what the distance was compared with', () => {
  mount();
  expect(screen.getByText(/at this trip's ₹26\/km/)).toBeInTheDocument();
  expect(screen.getByText(/vs the usual route/)).toBeInTheDocument();
  expect(screen.getByText('15:32')).toBeInTheDocument();
  expect(screen.getByText('16:13')).toBeInTheDocument();
});

it('the legend lists a layer only while it is drawn', () => {
  const { unmount } = mount();
  expect(screen.getByText(/Usual route \(from 6 trips\)/)).toBeInTheDocument();
  expect(screen.queryByText('Whole trip as driven')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Whole trip' }));
  expect(screen.getByText('Whole trip as driven')).toBeInTheDocument();
  unmount();
  mount({ ...detail, corridor: null });
  expect(screen.queryByText(/Usual route \(/)).not.toBeInTheDocument();
});
