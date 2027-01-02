// Shared helpers for the Trip Report. Its API returns every row (capped at
// 5,000) in one response and rejects unknown params, so search and paging
// happen here over the loaded set. It takes `from`/`to` (per the Trip
// Economics API contract), not `startDate`/`endDate`.
import { formatNumber } from './mileageIntervalReportUtils';
import {
  REPORT_PAGE_SIZE,
  compactParams,
  istDayEnd,
  istDayStart,
  istDaysAgo,
  istToday,
  rangeLabel,
} from './reportFilters';

export const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export const buildTripFilterParams = ({ from, to, vehicleId, manufacturer } = {}) =>
  compactParams({
    from: istDayStart(from),
    to: istDayEnd(to),
    vehicleId,
    manufacturer,
  });

export const EMPTY_RANGE = { from: '', to: '' };

/** The "Last 30 days" quick range: today and the 29 IST days before it. */
export const defaultTripRange = () => ({ from: istDaysAgo(29), to: istToday() });

export const rangeFilterCount = (range, defaults = EMPTY_RANGE) =>
  (range.from !== defaults.from ? 1 : 0) + (range.to !== defaults.to ? 1 : 0);

/** A copy of `rows`, newest `dateOf(row)` first; undated rows go last. */
export function newestFirst(rows, dateOf) {
  const timed = (Array.isArray(rows) ? rows : []).map((row) => {
    const value = dateOf(row);
    const t = value ? new Date(value).getTime() : NaN;
    return { row, t: Number.isFinite(t) ? t : -Infinity };
  });
  timed.sort((a, b) => (a.t === b.t ? 0 : b.t > a.t ? 1 : -1));
  return timed.map(({ row }) => row);
}

/** Sum of `valueOf(row)`; null when no row carries a number. */
export function sumOf(rows, valueOf) {
  let total = null;
  rows.forEach((row) => {
    const v = numOrNull(valueOf(row));
    if (v != null) total = (total ?? 0) + v;
  });
  return total;
}

const ROW_CAP = 5000;

/**
 * "11–20 of 54 trips", plus a note when the API stopped at its 5,000-record
 * cap. `capNoun` names what was capped (a rolled-up view caps trips, not groups).
 */
export function tripReportSummary({
  page,
  total,
  noun,
  truncated = false,
  capNoun = 'rows',
  pageSize = REPORT_PAGE_SIZE,
}) {
  const base = `${rangeLabel(page, pageSize, total)} ${noun}`;
  return truncated
    ? `${base} · capped at ${formatNumber(ROW_CAP)} ${capNoun} — narrow the dates to see the rest`
    : base;
}
