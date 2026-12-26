import { describe, expect, it } from 'vitest';
import { idlingDuration } from './idlingDuration';

describe('idlingDuration', () => {
  it('counts unpriced excess duration independently of the price of short stops', () => {
    expect(
      idlingDuration([
        { durationMin: 60, legitimacy: 'excess', rupees: null },
        { durationMin: 60, legitimacy: 'short', rupees: 100 },
      ]),
    ).toEqual({ excessShare: 0.5, shortShare: 0.5, normalShare: 0, unknownShare: 0 });
  });

  it('keeps unclassified duration distinct from normal', () => {
    expect(
      idlingDuration([
        { durationMin: 60, legitimacy: 'excess' },
        { durationMin: 30, legitimacy: 'refuel' },
        { durationMin: 30, legitimacy: null },
      ]),
    ).toEqual({ excessShare: 0.5, shortShare: 0, normalShare: 0.25, unknownShare: 0.25 });
  });

  it('does not claim a known split when recorded durations are missing', () => {
    expect(
      idlingDuration([
        { durationMin: 60, legitimacy: 'legit' },
        { durationMin: null, legitimacy: 'excess' },
      ]).excessShare,
    ).toBeNull();
    expect(idlingDuration([]).excessShare).toBeNull();
  });

  it('excludes key-on and unverified time from confirmed engine-on shares', () => {
    expect(
      idlingDuration([
        { durationMin: 60, legitimacy: 'excess', consumptionBasis: 'MEASURED_COUNTER' },
        { durationMin: 600, legitimacy: 'legit', durationBasis: 'IGNITION' },
        { durationMin: 600, legitimacy: 'legit', consumptionBasis: 'UNKNOWN' },
      ]),
    ).toEqual({ excessShare: 1, shortShare: 0, normalShare: 0, unknownShare: 0 });
  });
});
