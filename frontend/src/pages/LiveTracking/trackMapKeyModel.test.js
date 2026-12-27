import { describe, expect, it } from 'vitest';
import { keyAreas, keyPlaceTypes, keyRouteSources } from './trackMapKeyModel';

describe('keyPlaceTypes', () => {
  it('lists drawn place types, most common first, unknown kept', () => {
    const places = [{ type: 'PLANT' }, { type: 'CUSTOMER' }, { type: 'CUSTOMER' }, {}];
    expect(keyPlaceTypes(places)).toEqual(['CUSTOMER', 'PLANT', 'UNKNOWN']);
  });
  it('caps the list and is empty with nothing drawn', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ type: `T${String(i).padStart(2, '0')}` }));
    expect(keyPlaceTypes(many)).toHaveLength(8);
    expect(keyPlaceTypes()).toEqual([]);
  });
});

describe('keyRouteSources', () => {
  it('returns only the line styles on the map, in a fixed order', () => {
    expect(keyRouteSources([{ source: 'NONE' }, { source: 'DRIVEN' }, {}])).toEqual([
      'DRIVEN',
      'NONE',
    ]);
    expect(keyRouteSources([])).toEqual([]);
  });
});

describe('keyAreas', () => {
  it('names the areas that are drawn and leaves out places with a pin only', () => {
    expect(
      keyAreas([
        { type: 'FUEL_PUMP' },
        { polygon: [{}] },
        { polygonParts: [[[]]] },
        { coreParts: [[[]]], risk: true },
      ]),
    ).toEqual(['type', 'risk']);
    expect(keyAreas([])).toEqual([]);
  });
});
