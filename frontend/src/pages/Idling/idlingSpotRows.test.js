import { describe, expect, it } from 'vitest';
import { hoursLabel } from '../PlaceHub/model/placeLabels';
import { filterSpots, nextSpotSort, truckLine, trucksOfSpot } from './idlingSpotRows.js';

describe('hoursLabel', () => {
  it('prints minutes under an hour and never "0.0 h" where time exists', () => {
    expect([0, 0.005, 0.0667, 0.34, 0.999, 1, 2.5, 16.8].map(hoursLabel)).toEqual([
      '0 min',
      'under 1 min',
      '4 min',
      '20 min',
      '1.0 h',
      '1.0 h',
      '2.5 h',
      '17 h',
    ]);
  });
});

describe('nextSpotSort', () => {
  it('turns the order around and never switches it off', () => {
    const high = { sortBy: 'hours', sortOrder: 'desc' };
    const low = nextSpotSort(high, 'hours');
    expect(low).toEqual({ sortBy: 'hours', sortOrder: 'asc' });
    expect(nextSpotSort(low, 'hours')).toEqual(high);
    expect(nextSpotSort(high, 'keyOn')).toEqual({ sortBy: 'keyOn', sortOrder: 'desc' });
    expect(nextSpotSort(high, 'location')).toEqual({ sortBy: 'location', sortOrder: 'asc' });
  });
});

describe('filterSpots', () => {
  it('keeps a spot whose key-on time is long enough', () => {
    const rows = [
      { id: 'a', hours: 0, ignitionHours: 3, trucks: [] },
      { id: 'b', hours: 0.1, ignitionHours: 0, trucks: [] },
    ];
    expect(filterSpots(rows, { minHours: 2 }).map((s) => s.id)).toEqual(['a']);
  });
});

describe('trucksOfSpot', () => {
  it('has one line per truck and keeps measured, key-on and unchecked time apart', () => {
    const rows = trucksOfSpot([
      { registrationNumber: 'WB01ZZ0001', durationBasis: 'IGNITION', ignitionMin: 12 },
      { registrationNumber: 'WB01ZZ0001', durationBasis: 'IGNITION', ignitionMin: 8 },
      { registrationNumber: 'WB01ZZ0002', durationMin: 72, legitimacy: 'excess' },
      { registrationNumber: 'WB01ZZ0002', durationMin: 5, legitimacy: 'short' },
      { registrationNumber: 'WB01ZZ0003', consumptionBasis: 'UNKNOWN', unverifiedMinutes: 40 },
    ]);
    expect(rows.map(truckLine)).toEqual([
      'WB01ZZ0002: 1.2 h excess, 5 min short or refuel',
      'WB01ZZ0001: 20 min key on',
      'WB01ZZ0003: 40 min not checked',
    ]);
  });
});
