import { describe, expect, it } from 'vitest';
import {
  placeOptions,
  placeText,
  readMinStay,
  reasonText,
  stayOptions,
  truckOptions,
  visitLinks,
} from './tripHistoryModel';

describe('stop history model', () => {
  it('prints the reasons the API sends in plain words, and nothing for an unknown one', () => {
    expect(reasonText('LOAD')).toBe('Loading');
    expect(reasonText('QUEUE')).toBe('Waiting in a queue');
    expect(reasonText('UNEXPLAINED')).toBeNull();
    expect(reasonText(null)).toBeNull();
  });

  it('names the place of a visit and the route of an oil report trip', () => {
    expect(placeText({ kind: 'VISIT', place: { name: 'Test Plant' } })).toBe('Test Plant');
    expect(placeText({ kind: 'VISIT', place: null })).toBe('Place not known');
    expect(
      placeText({
        kind: 'REGISTER_TRIP',
        register: { from: 'Test Plant', to: ['Test Drop'], driver: 'Test Driver' },
      }),
    ).toBe('Test Plant → Test Drop · Test Driver');
  });

  it('reads the minimum stay of a link and keeps an unusual one as a choice', () => {
    expect(readMinStay('180')).toBe(180);
    expect(readMinStay('-5')).toBe(0);
    expect(readMinStay('abc')).toBe(0);
    expect(stayOptions(180).at(-1).label).toBe('24 hours or more');
    expect(stayOptions(45).at(-1)).toEqual({ key: '45', label: '45 min or more' });
  });

  it('lists the trucks by plate and keeps a plate the list does not have', () => {
    const trucks = [
      { _id: 'b', registrationNumber: 'WB01ZZ0002' },
      { _id: 'a', registrationNumber: 'WB01ZZ0001' },
      { _id: 'x' },
    ];
    expect(truckOptions(trucks, '').map((o) => o.key)).toEqual(['', 'a', 'b']);
    expect(truckOptions(trucks, 'WB01ZZ0009')[1]).toEqual({
      key: 'WB01ZZ0009',
      label: 'WB01ZZ0009',
    });
  });

  it('offers the places with their number of visits', () => {
    const counts = [
      { place: { id: 'p1', name: 'Test Plant' }, visits: 12 },
      { place: { id: 'p2', name: null }, visits: 3 },
    ];
    expect(placeOptions(counts, 'p1').map((o) => o.label)).toEqual([
      'All places',
      'Test Plant (12)',
      'Place without a name (3)',
    ]);
    expect(placeOptions([], 'p9')[1]).toEqual({ key: 'p9', label: 'Selected place' });
  });

  it('opens both links on the trip page with a way back to the same list', () => {
    const links = visitLinks(
      { trip: { to: '/trips/t1' }, replay: { to: '/trips/t1/track' } },
      '/auto-trips?tab=history&range=7d',
    );
    expect(links.trip).toBe('/auto-trips/t1?returnTo=%2Fauto-trips%3Ftab%3Dhistory%26range%3D7d');
    expect(links.map).toBe(
      '/auto-trips/t1?play=1&returnTo=%2Fauto-trips%3Ftab%3Dhistory%26range%3D7d',
    );
    expect(visitLinks({ trip: null, replay: null }, '/auto-trips')).toEqual({
      trip: null,
      map: null,
    });
  });
});
