import { describe, expect, it } from 'vitest';
import headlineRows from './headlineRows';

const rows = (...keys) => keys.map((key) => ({ key }));

describe('headlineRows', () => {
  it('picks the section’s preferred keys and keeps the page order', () => {
    const { headline, rest } = headlineRows(
      rows('advanceInr', 'tollInr', 'dieselBillLitres', 'dieselBillInr', 'expenseRecordedInr'),
      'moneyOut',
    );
    expect(headline.map((r) => r.key)).toEqual(['tollInr', 'dieselBillInr', 'expenseRecordedInr']);
    expect(rest.map((r) => r.key)).toEqual(['advanceInr', 'dieselBillLitres']);
  });

  it('tops up from the other rows when preferred keys are missing', () => {
    const { headline, rest } = headlineRows(rows('a', 'trips', 'b', 'c'), 'yesterdaysWork');
    expect(headline.map((r) => r.key)).toEqual(['a', 'trips', 'b']);
    expect(rest.map((r) => r.key)).toEqual(['c']);
  });

  it('has nothing to expand when every row fits', () => {
    expect(headlineRows(rows('trips', 'km'), 'yesterdaysWork').rest).toEqual([]);
    expect(headlineRows(null, 'trend')).toEqual({ headline: [], rest: [] });
  });
});
