import { toISTDateString } from '../../utils/dateUtils';
import {
  DAY_END,
  DAY_START,
  momentEnd,
  momentStart,
  rangeProblem,
  rangeText,
  toMoment,
} from '../../utils/istRange';

/**
 * The Trip list's date range: which trips to show by the time the truck left the
 * pickup. Kept in the URL (?range=7d, or ?range=custom&from=YYYY-MM-DD&to=YYYY-MM-DD,
 * each end optionally with an hour: from=2026-12-23T11:00) so Back from a trip lands
 * on the same period.
 *
 * Days are IST calendar days whatever the browser's zone, the same days the
 * "Left plant" column prints.
 */

export const RANGE_PRESETS = [
  { key: 'all', label: 'All time' },
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '3m', label: 'Last 3 months' },
];

export const ALL_TIME = { range: 'all' };

const PRESET_KEYS = new Set(RANGE_PRESETS.map((p) => p.key));

const istStart = (ymd) => new Date(`${ymd}T00:00:00+05:30`);

/** Calendar arithmetic on a YYYY-MM-DD, in UTC so no zone can shift the day. */
export function shiftYmd(ymd, { days = 0, months = 0 } = {}) {
  const [y, m, d] = ymd.split('-').map(Number);
  if (months) {
    const first = new Date(Date.UTC(y, m - 1 + months, 1));
    const lastDay = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    first.setUTCDate(Math.min(d, lastDay));
    return first.toISOString().slice(0, 10);
  }
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * URL → range. Anything malformed reads as All time rather than a broken filter.
 * A link that only carries from and to (no range=custom) is a custom range too.
 */
export function readRange(searchParams) {
  const range = searchParams.get('range');
  if (PRESET_KEYS.has(range)) return { range };
  const picked = {
    from: toMoment(searchParams.get('from'), DAY_START),
    to: toMoment(searchParams.get('to'), DAY_END),
  };
  return rangeProblem(picked) ? ALL_TIME : { range: 'custom', ...picked };
}

/** Range → URL, leaving every other param alone. All time is the bare URL. */
export function writeRange(searchParams, value) {
  const next = new URLSearchParams(searchParams);
  ['range', 'from', 'to'].forEach((k) => next.delete(k));
  if (value.range && value.range !== 'all') next.set('range', value.range);
  if (value.range === 'custom') {
    next.set('from', value.from);
    next.set('to', value.to);
  }
  return next;
}

/**
 * Range → the list API's { from, to } instants. Presets leave `to` open so a trip
 * that leaves while the page is open still belongs to "Today".
 */
export function rangeToParams(value, now = new Date()) {
  const today = toISTDateString(now);
  switch (value.range) {
    case 'today':
      return { from: istStart(today).toISOString() };
    case '7d':
      return { from: istStart(shiftYmd(today, { days: -6 })).toISOString() };
    case '30d':
      return { from: istStart(shiftYmd(today, { days: -29 })).toISOString() };
    case '3m':
      return { from: istStart(shiftYmd(today, { months: -3 })).toISOString() };
    case 'custom':
      return {
        from: momentStart(value.from).toISOString(),
        to: momentEnd(value.to).toISOString(),
      };
    default:
      return {};
  }
}

/** "Last 7 days", "3 Oct – 9 Oct", or with its hours "23 Dec 2026, 11:00 – 13:00". */
export function rangeLabel(value, now = new Date()) {
  if (value.range === 'custom') return rangeText(value, now);
  return (RANGE_PRESETS.find((p) => p.key === value.range) || RANGE_PRESETS[0]).label;
}
