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

describe('Fair report notes', () => {
  it('reads the server notes into one warning, one plate list and plain sentences', async () => {
    const { readNotes } = await import('./fairDnaModel');
    const read = readNotes([
      'the trace read stopped at its cap of 2000 rows; the window is longer than the fleet history',
      'no vehicle record for NA',
      'no vehicle record for WB11G0962',
      'no vehicle record for NA',
      'no vehicle record for WB11G0962',
      "12.5 km of the fleet's driving had no driver and is not in anybody's expectation",
      'something new from the server',
    ]);
    expect(read.capped).toBe(2000);
    expect(read.unknownPlates).toEqual(['NA', 'WB11G0962']);
    expect(read.other).toEqual([
      "12.5 km of the fleet's driving had no driver on record, so it counts in nobody's expectation.",
      'Something new from the server.',
    ]);
  });
});
