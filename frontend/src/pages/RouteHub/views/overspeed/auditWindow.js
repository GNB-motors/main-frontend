import { formatIstDate } from '@/utils/redesign/format';

/** The longest window the speed audit reads: the API's limits.maxWindowDays. */
export const MAX_AUDIT_DAYS = 7;

const DAY_MS = 24 * 3600 * 1000;
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '');

/**
 * The window one audit covers: the page's period, a linked window, or the last
 * `hours`. A period longer than the audit can read is cut to its last 7 days,
 * and `note` says so, so the figures are never read as the whole period's.
 */
export function auditWindow({ fromDay, toDay, linkedFrom, linkedTo, hours, now = new Date() }) {
  let from;
  let to;
  let label = 'selected period';
  if (isDay(fromDay) && isDay(toDay)) {
    from = new Date(`${fromDay}T00:00:00+05:30`);
    to = new Date(`${toDay}T23:59:59.999+05:30`);
  } else if (linkedFrom && linkedTo && Date.parse(linkedFrom) < Date.parse(linkedTo)) {
    from = new Date(linkedFrom);
    to = new Date(linkedTo);
  } else {
    to = now;
    from = new Date(to.getTime() - hours * 3600000);
    label = `last ${hours} h`;
  }
  const earliest = new Date(Math.ceil(to.getTime() / 1000) * 1000 - MAX_AUDIT_DAYS * DAY_MS);
  if (from >= earliest) return { from, to, label, note: null };
  const range = `${formatIstDate(earliest)} – ${formatIstDate(to)}`;
  return {
    from: earliest,
    to,
    label: range,
    note: `The speed audit covers up to ${MAX_AUDIT_DAYS} days: showing ${range}.`,
  };
}
