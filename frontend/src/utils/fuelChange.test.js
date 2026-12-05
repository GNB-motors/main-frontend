import { describe, expect, it } from 'vitest';
import { fuelChangeLine, signedFuelChange } from './fuelChange';

describe('fuel change', () => {
  it('signs by the tank levels when both are known', () => {
    expect(signedFuelChange({ before: 289, after: 272, change: 17 })).toBe(-17);
    expect(fuelChangeLine({ before: 289, after: 272, change: 17 })).toBe('−17 L (289 → 272 L)');
  });

  it('treats a size without levels as a loss when it is a drop', () => {
    expect(fuelChangeLine({ change: 12, drop: true })).toBe('−12 L');
    expect(fuelChangeLine({ change: 12 })).toBe('+12 L');
  });

  it('says so when nothing was reported, never zero', () => {
    expect(signedFuelChange({})).toBeNull();
    expect(fuelChangeLine({})).toBe('Fuel change not reported');
  });
});
