import { describe, expect, it } from 'vitest';
import {
  groupTrips,
  isTripGroup,
  loadedMileage,
  loadedMileageDoubt,
  TRIP_FILE_COLUMNS,
  TRIP_TABLE_COLUMNS,
  tripFileRow,
  tripGroupColumns,
  tripGroupFileColumns,
  tripGroupFileRow,
  tripGroupNoun,
  tripMinutes,
  tripTimeDetails,
  tripTotals,
  unloadedAt,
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
    const onScreen = TRIP_TABLE_COLUMNS.map((c) => c.label);
    const inFile = TRIP_FILE_COLUMNS.map((c) => c.label);
    // Every column on screen is in the file, in the same order.
    expect(inFile.filter((label) => onScreen.includes(label))).toEqual(onScreen);
    expect(inFile.filter((label) => !onScreen.includes(label))).toEqual([
      'Reached unloading',
      'Loaded km source',
      'Odometer at loading',
      'Odometer at unloading',
    ]);
  });

  it('keeps the arrival off the table but in the file and in the time hover', () => {
    expect(tripFileRow(trip).reachedAt).toMatch(/2:24/);
    const [left, reached] = tripTimeDetails(trip);
    expect(left).toMatch(/^Left loading: .*1:09/);
    expect(reached).toMatch(/^Reached unloading: .*2:24/);
    expect(tripTimeDetails({ ...trip, reachedAt: null })[1]).toBe(
      'Reached unloading: not recorded',
    );
  });

  it('shows the loaded km and the empty km back, and never the empty km before loading', () => {
    const labels = TRIP_TABLE_COLUMNS.map((c) => c.label);
    expect(labels.slice(6, 8)).toEqual(['Loaded km', 'Empty km back']);
    expect(labels).toContain('Assigned driver');
    const row = tripFileRow({ ...trip, kmApproach: 41.2, kmReturn: 38, distanceSource: 'ROAD' });
    expect(row).toMatchObject({ kmReturn: 38, distanceSource: 'Road' });
    // The empty km before loading is the previous trip's empty km back: listed, it is counted twice.
    expect(row).not.toHaveProperty('kmApproach');
  });

  it('says so when the unloading place is an unnamed turnaround', () => {
    expect(unloadedAt(trip)).toBe('Wharfwall');
    expect(unloadedAt({ ...trip, to: null, dropSource: 'INFERRED_TURNAROUND' })).toBe(
      'Unnamed turnaround',
    );
    expect(unloadedAt({ ...trip, to: null, dropSource: 'GEOFENCE' })).toBeNull();
  });

  it('marks a loaded km/L no loaded truck can do, and leaves the figure as it is', () => {
    expect(loadedMileageDoubt({ ...trip, mileageKmPerL: 3.4 })).toBeNull();
    expect(loadedMileageDoubt({ ...trip, mileageKmPerL: null })).toBeNull();
    expect(loadedMileageDoubt({ ...trip, mileageKmPerL: 13.5 })).toMatch(/Outside 0\.8–8 km\/L/);
    expect(loadedMileageDoubt({ ...trip, mileageKmPerL: 0.4 })).toMatch(/Outside 0\.8–8 km\/L/);
    const mileage = TRIP_TABLE_COLUMNS.find((c) => c.key === 'mileageKmPerL');
    expect(mileage.render({ ...trip, mileageKmPerL: 13.5 })).toBe('13.50');
  });

  it('prints a dash, never a zero, for what was not measured', () => {
    const fuel = TRIP_TABLE_COLUMNS.find((c) => c.key === 'fuelUsedL');
    expect(fuel.render(trip)).toBe('—');
  });

  it('totals trips, trucks, km and the middle time', () => {
    const slow = { ...trip, vehicleNumber: 'UP64BT7785', reachedAt: '2026-12-14T21:39:00.000Z' };
    expect(tripTotals([trip, slow])).toEqual({
      trips: 2,
      trucks: 2,
      km: 39.92,
      emptyKm: null,
      emptyTrips: 0,
      emptySharePct: null,
      typicalMin: 98,
    });
    expect(tripTotals([])).toEqual({
      trips: 0,
      trucks: 0,
      km: null,
      emptyKm: null,
      emptyTrips: 0,
      emptySharePct: null,
      typicalMin: null,
    });
  });

  it('counts the empty km back once, and its share only over trips that measured both', () => {
    const measured = { ...trip, distanceKm: 40, kmApproach: 35, kmReturn: 25 };
    const noReturn = { ...trip, distanceKm: 20, kmApproach: 20, kmReturn: null };
    const totals = tripTotals([measured, noReturn, trip]);
    expect(totals.emptyKm).toBe(25);
    expect(totals.emptyTrips).toBe(1);
    expect(totals.km).toBeCloseTo(79.96, 2);
    // 25 of (40 + 25): the trips with no empty figure are left out, not read as zero.
    expect(totals.emptySharePct).toBe(38);
  });
});

describe('trips rolled up', () => {
  const rows = [
    {
      vehicleNumber: 'XX00AA0001',
      from: 'Plant A',
      leftAt: '2026-12-30T05:00:00.000Z',
      reachedAt: '2026-12-30T09:00:00.000Z',
      distanceKm: 200,
      kmReturn: 180,
      fuelUsedL: 60,
    },
    {
      vehicleNumber: 'XX00AA0001',
      from: 'Plant A',
      // 20:00 UTC is already the next day in India.
      leftAt: '2026-12-30T20:00:00.000Z',
      reachedAt: '2026-12-30T22:00:00.000Z',
      distanceKm: 100,
      kmReturn: null,
      fuelUsedL: 5,
    },
    {
      vehicleNumber: 'XX00AA0002',
      from: null,
      leftAt: '2026-12-31T04:00:00.000Z',
      reachedAt: '2026-12-31T10:00:00.000Z',
      distanceKm: 300,
      kmReturn: 300,
      fuelUsedL: null,
    },
  ];

  it('knows which views are rolled up', () => {
    expect(isTripGroup('trip')).toBe(false);
    expect(isTripGroup('vehicle')).toBe(true);
    expect(isTripGroup('anything')).toBe(false);
    expect(tripGroupNoun('place')).toBe('loading places');
    expect(groupTrips(rows, 'trip')).toEqual([]);
  });

  it('rolls up by vehicle, busiest first, adding up to the trips under it', () => {
    const [first, second] = groupTrips(rows, 'vehicle');
    expect(first).toMatchObject({ label: 'XX00AA0001', trips: 2, km: 300, emptyKm: 180 });
    expect(second).toMatchObject({ label: 'XX00AA0002', trips: 1, km: 300, emptyKm: 300 });
    // Only the first trip has both figures: 180 ÷ (200 + 180).
    expect(first).toMatchObject({ emptyTrips: 1, emptySharePct: 47 });
  });

  it('rolls up by Indian day, newest first', () => {
    const days = groupTrips(rows, 'day');
    expect(days.map((d) => d.label)).toEqual(['31 Dec 2026', '30 Dec 2026']);
    expect(days.map((d) => d.trips)).toEqual([2, 1]);
  });

  it('keeps trips with no loading place in a named group of their own, last', () => {
    const places = groupTrips(rows, 'place');
    expect(places.map((p) => p.label)).toEqual(['Plant A', 'Loading place not named']);
    expect(places[1]).toMatchObject({ named: false, trips: 1 });
  });

  it('works the loaded km/L only over trips a loaded truck could have done', () => {
    // 200 km ÷ 60 L is sound; 100 km ÷ 5 L is 20 km/L and is left out.
    expect(loadedMileage(rows)).toMatchObject({
      fuelL: 65,
      fuelTrips: 2,
      kmPerLTrips: 1,
      kmPerLLeftOut: 1,
    });
    expect(loadedMileage(rows).kmPerL).toBeCloseTo(3.33, 2);
    expect(loadedMileage([rows[2]])).toMatchObject({ fuelL: null, kmPerL: null });
  });

  it('says which trips each rolled-up figure rests on', () => {
    const [group] = groupTrips(rows, 'vehicle');
    const column = (key) => tripGroupColumns('vehicle').find((c) => c.key === key);
    expect(column('emptySharePct').hint(group)[1]).toBe('Over 1 of 2 trips that have both figures');
    expect(column('fuelL').hint(group)[0]).toMatch(/read on 2 of 2 trips/);
    expect(column('kmPerL').hint(group)).toEqual([
      'Loaded km ÷ loaded diesel over 1 of 2 trips',
      '1 left out: outside 0.8–8 km/L',
    ]);
    expect(column('kmPerL').show(column('kmPerL').value(group))).toBe('3.33');
  });

  it('lists the trucks column only when the group is not a vehicle', () => {
    const keys = (groupBy) => tripGroupFileColumns(groupBy).map((c) => c.key);
    expect(keys('vehicle')).not.toContain('trucks');
    expect(keys('day')).toContain('trucks');
    const [day] = groupTrips(rows, 'day');
    expect(tripGroupFileRow('day')(day)).toMatchObject({
      label: '31 Dec 2026',
      trips: 2,
      trucks: 2,
    });
  });
});
