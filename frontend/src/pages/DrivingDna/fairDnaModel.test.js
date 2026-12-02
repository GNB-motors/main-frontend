import { describe, it, expect } from 'vitest';
import {
  metricValues,
  displayedNumber,
  numberText,
  comparisonLabel,
  intervalText,
} from './fairDnaModel';
describe('Fair metric presentation', () => {
  it('uses per-100-km rates when supplied and preserves a real zero', () => {
    expect(
      metricValues({
        observedPer100Km: 0,
        expectedPer100Km: 2,
        observed: 20,
        unit: 'events per 100 km',
      }),
    ).toEqual({ observed: 0, expected: 2, unit: 'events per 100 km' });
  });
  it('normalises shares and pace against their recorded exposure only', () => {
    expect(metricValues({ kind: 'SHARE', observed: 10, expected: 20, exposure: 100 })).toEqual({
      observed: 10,
      expected: 20,
      unit: '%',
    });
    expect(
      metricValues({ kind: 'COUNT', observed: 120, expected: 60, exposure: 20, unit: 's per km' }),
    ).toEqual({ observed: 6, expected: 3, unit: 's per km' });
    expect(metricValues({ observed: null, expected: null, exposure: 0 }).observed).toBeNull();
  });
  it('keeps missing intervals and measures unknown without inventing a grade', () => {
    expect(numberText(null)).toBe('—');
    expect(intervalText({ interval: null })).toBe('Not available');
    expect(comparisonLabel({ ratio: null, grade: null }).label).toBe('Not compared');
    expect(displayedNumber(1.23456)).toBe(1.23);
  });
});
