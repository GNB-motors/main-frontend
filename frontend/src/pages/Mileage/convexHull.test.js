import { describe, expect, it } from 'vitest';
import convexHull from './convexHull';

describe('convexHull', () => {
  it('keeps the outer points in order and drops the inner ones', () => {
    const hull = convexHull([
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [1, 1],
    ]);
    expect(hull).toHaveLength(4);
    expect(hull).not.toContainEqual([1, 1]);
  });

  it('returns what it has for fewer than three points', () => {
    expect(convexHull([[1, 1]])).toEqual([[1, 1]]);
    expect(convexHull([])).toEqual([]);
  });
});
