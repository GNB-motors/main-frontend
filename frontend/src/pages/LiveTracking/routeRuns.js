/** How many runs a route shows at first, and how many one click adds. */
export const RUNS_AT_FIRST = 5;
export const RUNS_PER_STEP = 10;
/** With more than this left, one more button opens everything at once. */
const SHOW_ALL_FROM = 20;

/**
 * What the two buttons under a list of runs offer: how many the next step adds
 * and whether "Show all" is worth a button. Every run opens in two clicks.
 */
export function runSteps(total, shown) {
  const left = Math.max(0, total - shown);
  return { next: Math.min(RUNS_PER_STEP, left), showAll: left > SHOW_ALL_FROM };
}
