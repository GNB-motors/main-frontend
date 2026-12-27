import IdlingConsoleService from './IdlingConsoleService.js';

const PAGE_SIZE = 100; // the most the endpoint gives at once
const AT_ONCE = 4;
/** A stop for a runaway list, far above a month of the largest fleet. */
export const MAX_IDLE_STOPS = 10000;

/**
 * Every past idle stop of a period, newest first. The endpoint pages; a screen
 * that adds the stops up needs all of them, or its totals and its costliest
 * spots describe only the last days.
 *
 * @returns {Promise<{ rows: Array, truncated: boolean }>} `truncated` only past MAX_IDLE_STOPS.
 */
export async function allIdleHistory({ from, to }, { signal } = {}) {
  const read = (page) =>
    IdlingConsoleService.getHistory({ from, to, page, limit: PAGE_SIZE }, { signal });
  const first = await read(1);
  const totalPages = first.meta?.totalPages || 1;
  const lastPage = Math.min(totalPages, MAX_IDLE_STOPS / PAGE_SIZE);
  const pages = [first.data || []];
  for (let next = 2; next <= lastPage; next += AT_ONCE) {
    const count = Math.min(AT_ONCE, lastPage - next + 1);
    const batch = await Promise.all(Array.from({ length: count }, (_, i) => read(next + i)));
    pages.push(...batch.map((page) => page.data || []));
  }
  // A stop that closes between two reads moves the rest down: one row can come twice.
  const seen = new Set();
  const rows = pages.flat().filter((stop) => {
    if (!stop._id) return true;
    if (seen.has(stop._id)) return false;
    seen.add(stop._id);
    return true;
  });
  return { rows, truncated: totalPages > lastPage };
}
