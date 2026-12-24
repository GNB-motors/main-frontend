import { describe, expect, it } from 'vitest';
import telematicsSummary from './telematicsSummary';

const rows = [
  {
    hasData: true,
    odometerKm: 300,
    gpsKm: 270,
    fuelL: 100,
    kmPerL: 3,
    gpsKmPerL: 2.7,
    loadedKm: 150,
    emptyKm: 120,
    otherKm: 30,
    currentLoad: { state: 'LOADED' },
  },
  {
    hasData: true,
    odometerKm: 100,
    gpsKm: 90,
    fuelL: 40,
    kmPerL: 2.5,
    gpsKmPerL: 2.25,
    loadedKm: null,
    emptyKm: null,
    otherKm: null,
    currentLoad: { state: 'EMPTY' },
  },
  {
    hasData: true,
    odometerKm: 50,
    gpsKm: 48,
    fuelL: null,
    currentLoad: { state: 'NO_DROP_FOUND' },
  },
  { hasData: false, currentLoad: { state: 'NO_TRIP' } },
];

describe('telematicsSummary', () => {
  it('works out fleet km/L only over trucks that have both distance and diesel', () => {
    const s = telematicsSummary(rows);
    expect(s.kmPerL).toBe(2.86); // 400 km / 140 L
    expect(s.gpsKmPerL).toBe(2.57); // 360 km / 140 L
    expect(s.measuredTrucks).toBe(2);
  });

  it('pairs fleet diesel with the km of the same days, not the whole window', () => {
    // Today's fuel is not in yet: 300 km driven, 100 L over the days that have
    // fuel, and those days ran 240 km (2.4 km/L). 300 / 100 would say 3.
    const s = telematicsSummary([
      {
        hasData: true,
        odometerKm: 300,
        gpsKm: 280,
        fuelL: 100,
        kmPerL: 2.4,
        gpsKmPerL: 2.2,
        fuelPending: true,
      },
    ]);
    expect(s.kmPerL).toBe(2.4);
    expect(s.gpsKmPerL).toBe(2.2);
  });

  it('totals distance over every reporting truck, with GPS as a share of the odometer', () => {
    const s = telematicsSummary(rows);
    expect(s.odometerKm).toBe(450);
    expect(s.gpsKm).toBe(408);
    expect(s.gpsShare).toBe(0.91);
  });

  it('splits loaded and empty only over trucks whose trip legs were measured', () => {
    const s = telematicsSummary(rows);
    expect(s.split).toEqual({
      trucks: 1,
      loadedKm: 150,
      emptyKm: 120,
      otherKm: 30,
      loadedShare: 0.5,
    });
  });

  it('counts trucks by what they are doing now and by silence', () => {
    const s = telematicsSummary(rows);
    expect(s.now).toEqual({ LOADED: 1, EMPTY: 1, NO_DROP_FOUND: 1, NO_TRIP: 1 });
    expect(s.trucks).toBe(4);
    expect(s.silent).toBe(1);
  });

  it('gives nulls, not zeros, when nothing was measured', () => {
    const s = telematicsSummary([{ hasData: false }]);
    expect(s.kmPerL).toBeNull();
    expect(s.odometerKm).toBeNull();
    expect(s.split).toBeNull();
  });
});
