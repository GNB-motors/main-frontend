import { describe, expect, it } from 'vitest';
import { truckLabel, truckMatches } from './truckMatches';

const trucks = [
  { _id: 'a', registrationNumber: 'WB11J8562', model: 'Signa 4825' },
  { _id: 'b', registrationNumber: 'WB23C1100', model: null },
  { _id: 'c', registrationNumber: 'OD02AB0001', model: 'Prima' },
];

describe('truckMatches', () => {
  it('labels a truck by plate and model when there is one', () => {
    expect(truckLabel(trucks[0])).toBe('WB11J8562 · Signa 4825');
    expect(truckLabel(trucks[1])).toBe('WB23C1100');
  });
  it('lists every truck when nothing is typed, so it works as a picker', () => {
    expect(truckMatches(trucks, '')).toEqual(trucks);
    expect(truckMatches(trucks, '   ')).toEqual(trucks);
    expect(truckMatches(null, '')).toEqual([]);
  });
  it('matches plate or model, ignoring case and spaces around the query', () => {
    expect(truckMatches(trucks, ' wb ').map((t) => t._id)).toEqual(['a', 'b']);
    expect(truckMatches(trucks, 'prima').map((t) => t._id)).toEqual(['c']);
  });
  it('caps the list', () => {
    expect(truckMatches(trucks, 'w', 1).map((t) => t._id)).toEqual(['a']);
  });
});
