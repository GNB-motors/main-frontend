import { describe, expect, it } from 'vitest';
import { RUNS_AT_FIRST, RUNS_PER_STEP, runSteps } from './routeRuns.js';

describe('runSteps', () => {
  it('offers the rest when less than one step is left', () => {
    expect(runSteps(8, 5)).toEqual({ next: 3, showAll: false });
    expect(runSteps(5, 5)).toEqual({ next: 0, showAll: false });
    expect(runSteps(0, 0)).toEqual({ next: 0, showAll: false });
  });

  it('never needs more than two clicks for the whole list', () => {
    for (let total = 0; total <= 200; total += 1) {
      const first = runSteps(total, Math.min(total, RUNS_AT_FIRST));
      const twoSteps = RUNS_AT_FIRST + 2 * RUNS_PER_STEP;
      expect(first.showAll || total <= twoSteps).toBe(true);
    }
  });
});
