import { describe, expect, it } from 'vitest';
import scatterTicks from './scatterTicks';

describe('scatterTicks', () => {
  it('rounds the axis out to round steps that cover the data', () => {
    expect(scatterTicks(0, 2270, 5)).toEqual({
      min: 0,
      max: 2500,
      ticks: [0, 500, 1000, 1500, 2000, 2500],
    });
    expect(scatterTicks(1.1, 4.9, 5)).toEqual({ min: 1, max: 5, ticks: [1, 2, 3, 4, 5] });
    expect(scatterTicks(1.3, 2.9, 5).ticks).toEqual([1.2, 1.6, 2, 2.4, 2.8, 3.2]);
  });

  it('still draws an axis for a single value or no data', () => {
    expect(scatterTicks(3, 3, 5).ticks.length).toBeGreaterThan(1);
    expect(scatterTicks(null, null, 5)).toEqual({ min: 0, max: 1, ticks: [0, 1] });
  });
});
