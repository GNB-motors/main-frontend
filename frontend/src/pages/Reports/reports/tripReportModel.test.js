import { describe, expect, it } from 'vitest';
import {
  TRIP_FILE_COLUMNS,
  TRIP_TABLE_COLUMNS,
  tripFileRow,
  tripMinutes,
  tripTotals,
} from './tripReportModel';

const trip = {
  vehicleNumber: 'UP64BT7779',
  from: 'Jayant',
  to: 'Wharfwall',
  leftAt: '2026-12-14T19:39:00.000Z',
  reachedAt: '2026-12-14T20:54:00.000Z',
  distanceKm: 19.96,
};

describe('tripReportModel', () => {
  it('counts the minutes on the road, and says nothing when a time is missing or backwards', () => {
    expect(tripMinutes(trip)).toBe(75);
    expect(tripMinutes({ ...trip, reachedAt: null })).toBeNull();
    expect(tripMinutes({ ...trip, reachedAt: '2026-12-14T10:00:00.000Z' })).toBeNull();
  });

  it('writes the file in Indian time, with the same columns as the table', () => {
    const row = tripFileRow(trip);
    // 19:39 UTC on the 14th is 1:09 in the night of the 15th in India.
    expect(row.leftAt).toMatch(/15/);
    expect(row.leftAt).toMatch(/1:09/);
    expect(row.fuelUsedL).toBeNull();
    expect(TRIP_FILE_COLUMNS.map((c) => c.label)).toEqual(TRIP_TABLE_COLUMNS.map((c) => c.label));
  });

  it('prints a dash, never a zero, for what was not measured', () => {
    const fuel = TRIP_TABLE_COLUMNS.find((c) => c.key === 'fuelUsedL');
    expect(fuel.render(trip)).toBe('—');
  });

  it('totals trips, trucks, km and the middle time', () => {
    const slow = { ...trip, vehicleNumber: 'UP64BT7785', reachedAt: '2026-12-14T21:39:00.000Z' };
    expect(tripTotals([trip, slow])).toEqual({ trips: 2, trucks: 2, km: 39.92, typicalMin: 98 });
    expect(tripTotals([])).toEqual({ trips: 0, trucks: 0, km: null, typicalMin: null });
  });
});
