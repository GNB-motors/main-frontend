import { expect, it } from 'vitest';
import defNote from './telematicsDefNote';
it('distinguishes missing data from a genuine reported zero', () => {
  expect(defNote({})).toBe('DEF not reported');
  expect(defNote({ defConsumedL: null })).toBe('DEF not reported');
  expect(defNote({ defConsumedL: 0, defCoverage: 'COMPLETE' })).toBeNull();
});
it('shows how partial the reported DEF total is', () => {
  expect(
    defNote({
      defConsumedL: 61,
      defCoverage: 'PARTIAL',
      defCoverageHours: 695,
      defExpectedHours: 696,
    }),
  ).toBe('Partial data · 99.9% covered');
  expect(
    defNote({
      defConsumedL: 5,
      defCoverage: 'PARTIAL',
      defCoverageHours: 12,
      defExpectedHours: 24,
    }),
  ).toBe('Partial data · 50.0% covered');
  expect(defNote({ defConsumedL: 5, defCoverage: 'PARTIAL' })).toBe('Partial data');
});
