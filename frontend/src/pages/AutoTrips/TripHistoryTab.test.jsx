import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useSearchParams } from 'react-router-dom';
import TripHistoryTab from './TripHistoryTab';
import { fleetViewService } from '../../services/fleetViewService';

vi.mock('../../services/fleetViewService', () => ({
  fleetViewService: { getTripsHistory: vi.fn() },
}));

const PLACE = { id: 'p1', kind: 'SITE', name: 'TEST PLANT', category: 'PLANT' };
const VISIT = {
  kind: 'VISIT',
  registrationNumber: 'WB01ZZ0001',
  place: PLACE,
  arrivedAt: '2026-11-01T12:40:00Z',
  departedAt: '2026-11-01T16:25:00Z',
  dwellMin: 225,
  purpose: 'LOAD',
  register: null,
  trip: { label: 'Open trip', to: '/trips/t1' },
  replay: { label: 'Replay', to: '/trips/t1/track' },
};
const REGISTER_TRIP = {
  kind: 'REGISTER_TRIP',
  registrationNumber: 'WB01ZZ0001',
  register: {
    date: '2026-03-31T18:30:00.000Z',
    from: 'TEST PLANT',
    to: ['TEST DROP'],
    driver: 'Test Driver',
  },
};
const VEHICLES = [{ _id: 'v1', registrationNumber: 'WB01ZZ0001' }];
const NO_TRUCK = { id: '', plate: '', vehicles: VEHICLES, resolving: false };

function Harness({ vehicle }) {
  const [params, setParams] = useSearchParams();
  return (
    <>
      <TripHistoryTab vehicle={vehicle} params={params} setParams={setParams} />
      <output aria-label="Current location">{useLocation().search}</output>
    </>
  );
}
const open = (search = '', vehicle = NO_TRUCK) =>
  render(
    <MemoryRouter initialEntries={[`/auto-trips?tab=history${search}`]}>
      <Harness vehicle={vehicle} />
    </MemoryRouter>,
  );
const answer = (items, countsByPlace = []) =>
  fleetViewService.getTripsHistory.mockResolvedValue({
    items,
    total: items.length,
    countsByPlace,
  });
async function choose(filter, choice) {
  fireEvent.click(screen.getByRole('combobox', { name: filter }));
  fireEvent.click(await screen.findByRole('option', { name: choice }));
}

describe('TripHistoryTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    answer([]);
  });

  it('is a table that says what each value is', async () => {
    answer([VISIT]);
    open();
    expect(await screen.findByText('TEST PLANT')).toBeInTheDocument();
    for (const name of ['Arrived', 'Truck', 'Place', 'Stayed', 'Reason'])
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    expect(screen.getByText('3 h 45 min')).toBeInTheDocument();
    expect(screen.getByText('Loading')).toBeInTheDocument();
  });

  it('opens the trip and its replay on pages that exist, with a way back', async () => {
    answer([VISIT]);
    open('&range=7d');
    const back = encodeURIComponent('/auto-trips?tab=history&range=7d');
    expect(await screen.findByRole('link', { name: 'Trip →' })).toHaveAttribute(
      'href',
      `/auto-trips/t1?returnTo=${back}`,
    );
    expect(screen.getByRole('link', { name: 'See on map →' })).toHaveAttribute(
      'href',
      `/auto-trips/t1?play=1&returnTo=${back}`,
    );
  });

  it('marks an oil report row and prints its Indian calendar day', async () => {
    answer([REGISTER_TRIP]);
    open();
    expect(await screen.findByText('From oil report')).toBeInTheDocument();
    expect(screen.getByText('1 Apr')).toBeInTheDocument();
    expect(screen.getByText('TEST PLANT → TEST DROP · Test Driver')).toBeInTheDocument();
  });

  it('says where history is kept from when there is nothing', async () => {
    open();
    expect(await screen.findByText(/History is kept from 15 Sep/)).toBeInTheDocument();
  });

  it('asks the server for the whole Indian days, the minimum stay and the page', async () => {
    open('&from=2026-11-04&to=2026-11-04&minDwellMin=180&page=2');
    await waitFor(() =>
      expect(fleetViewService.getTripsHistory).toHaveBeenLastCalledWith(
        expect.objectContaining({
          from: '2026-11-03T18:30:00.000Z',
          to: '2026-11-04T18:29:59.999Z',
          minDwellMin: 180,
          sort: 'longest',
          page: 2,
          limit: 50,
        }),
      ),
    );
    expect(screen.getByRole('group', { name: 'Stayed filter' })).toHaveTextContent(
      '3 hours or more',
    );
  });

  it('filters by truck, place and minimum stay, and keeps the choice in the URL', async () => {
    answer([VISIT], [{ place: PLACE, visits: 14 }]);
    open('&page=3');
    await screen.findByText('Loading');
    await choose('Place', 'TEST PLANT (14)');
    await waitFor(() =>
      expect(fleetViewService.getTripsHistory).toHaveBeenCalledWith(
        expect.objectContaining({ site: 'p1', page: 1, limit: 50 }),
      ),
    );
    await choose('Stayed', '1 hour or more');
    await waitFor(() =>
      expect(fleetViewService.getTripsHistory).toHaveBeenCalledWith(
        expect.objectContaining({ site: 'p1', minDwellMin: 60 }),
      ),
    );
    await choose('Truck', 'WB01ZZ0001');
    const url = screen.getByLabelText('Current location');
    await waitFor(() => expect(url).toHaveTextContent('vehicleId=v1'));
    expect(url).toHaveTextContent('site=p1');
    expect(url).toHaveTextContent('minDwellMin=60');
    expect(url).not.toHaveTextContent('page=');
  });

  it('waits for the plate of a chosen truck instead of asking for the whole fleet', () => {
    open('&vehicleId=v1', { id: 'v1', plate: '', vehicles: [], resolving: true });
    expect(fleetViewService.getTripsHistory).not.toHaveBeenCalled();
  });
});
