import { describe, expect, it } from 'vitest';
import telematicsDistanceCheck from './telematicsDistanceCheck';

describe('telematicsDistanceCheck', () => {
  it('flags GPS and odometer that disagree by more than a quarter', () => {
    expect(telematicsDistanceCheck({ odometerKm: 183, gpsKm: 115 })).toEqual({
      flagged: true,
      text: 'GPS and odometer differ by 37%',
    });
  });

  it('accepts the usual GPS shortfall from fixes a few minutes apart', () => {
    expect(telematicsDistanceCheck({ odometerKm: 300, gpsKm: 276 }).flagged).toBe(false);
  });

  it('does not judge short runs or missing readings', () => {
    expect(telematicsDistanceCheck({ odometerKm: 12, gpsKm: 4 }).flagged).toBe(false);
    expect(telematicsDistanceCheck({ odometerKm: null, gpsKm: 40 }).flagged).toBe(false);
  });
});
