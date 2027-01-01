import { describe, expect, it } from 'vitest';
import {
  legParams,
  readTripFilters,
  readTripView,
  VIEW,
  viewParams,
  withParams,
} from './tripViews';

const url = (query) => new URLSearchParams(query);

describe('the views of the Trips page', () => {
  it('every link that was ever sent out lands on its view', () => {
    expect(readTripView(url(''))).toBe(VIEW.TRIPS);
    expect(readTripView(url('status=OPEN'))).toBe(VIEW.TRIPS);
    expect(readTripView(url('tab=history&minDwellMin=180'))).toBe(VIEW.HISTORY);
    expect(readTripView(url('tab=questions'))).toBe(VIEW.PLACES);
    expect(readTripView(url('status=PLANNED'))).toBe(VIEW.PLANNED);
    expect(readTripView(url('tab=nonsense'))).toBe(VIEW.TRIPS);
  });

  it('switching keeps the period, the truck and the filters of the list', () => {
    const list = url('range=7d&vehicleId=v1&status=NEEDS_REVIEW&page=3');
    const places = viewParams(list, VIEW.PLACES);
    expect(places.toString()).toBe('range=7d&vehicleId=v1&status=NEEDS_REVIEW&tab=questions');
    expect(viewParams(places, VIEW.TRIPS).toString()).toBe(
      'range=7d&vehicleId=v1&status=NEEDS_REVIEW',
    );
  });

  it('Planned replaces the status, and leaves nothing behind', () => {
    const planned = viewParams(url('range=7d&status=OPEN&tab=history'), VIEW.PLANNED);
    expect(planned.toString()).toBe('range=7d&status=PLANNED');
    expect(viewParams(planned, VIEW.TRIPS).toString()).toBe('range=7d');
    expect(viewParams(planned, VIEW.HISTORY).toString()).toBe('range=7d&tab=history');
  });
});

describe('the filters of the list', () => {
  it('the old plant-to-plant link is the leg filter', () => {
    expect(readTripFilters(url('status=REPOSITION'))).toMatchObject({
      status: '',
      leg: 'REPOSITION',
    });
    expect(readTripFilters(url('status=OPEN&leg=REPOSITION'))).toMatchObject({
      status: 'OPEN',
      leg: 'REPOSITION',
    });
    expect(legParams(url('status=REPOSITION&range=7d'), '').toString()).toBe('range=7d');
    expect(legParams(url('status=OPEN'), 'REPOSITION').toString()).toBe(
      'status=OPEN&leg=REPOSITION',
    );
  });

  it('an unknown status is no filter, and a change starts at page 1', () => {
    expect(readTripFilters(url('status=NOPE')).status).toBe('');
    expect(withParams(url('page=4&sapVerdict=OVER'), { sapVerdict: '' }).toString()).toBe('');
  });
});
