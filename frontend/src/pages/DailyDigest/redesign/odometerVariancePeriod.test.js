import { describe, expect, it } from 'vitest';
import variancePeriod from './odometerVariancePeriod';

describe('variancePeriod', () => {
  it('covers 14 whole IST days ending with and including the picked day', () => {
    expect(variancePeriod('2026-12-17')).toEqual({
      from: '2026-12-03T18:30:00.000Z',
      to: '2026-12-17T18:30:00.000Z',
      firstDay: '2026-12-04',
      lastDay: '2026-12-17',
    });
  });

  it('crosses a month and year boundary', () => {
    const p = variancePeriod('2027-01-05');
    expect(p.firstDay).toBe('2026-12-23');
    expect(p.from).toBe('2026-12-22T18:30:00.000Z');
    expect(p.to).toBe('2027-01-05T18:30:00.000Z');
  });

  it('is null for anything that is not a day', () => {
    expect(variancePeriod('')).toBeNull();
    expect(variancePeriod(null)).toBeNull();
    expect(variancePeriod('17/12/2026')).toBeNull();
  });
});
