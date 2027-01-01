import { describe, expect, it } from 'vitest';
import fleetDistance from './fleetDistance';

describe('fleetDistance', () => {
  it('adds GPS trucks to the figure and says the silent km apart', () => {
    expect(
      fleetDistance({
        distanceKm: 10500,
        odometerKm: 10000,
        gpsDistanceKm: 500,
        silentKm: 640,
        odometerFrozenTrucks: 1,
        gpsKm: 9500,
        gpsShare: 0.95,
      }),
    ).toEqual({
      value: 10500,
      unit: 'km',
      alert: '1 odometer not working',
      note: '+640 km while trucks were not reporting · 500 km of it by GPS · GPS reads 95% of the odometer',
    });
  });

  it('says a fleet without odometers is measured by GPS', () => {
    expect(
      fleetDistance({ distanceKm: 8400, odometerKm: null, gpsDistanceKm: 8400 }),
    ).toMatchObject({
      value: 8400,
      unit: 'km · by GPS',
      alert: null,
    });
  });

  it('keeps the odometer figure of an older backend', () => {
    expect(fleetDistance({ odometerKm: 320, gpsKm: null })).toMatchObject({
      value: 320,
      unit: 'km · odometer',
      note: 'No GPS distance in these dates',
    });
  });
});
