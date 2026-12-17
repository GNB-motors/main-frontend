const DAY_MS = 24 * 3600 * 1000;
export const VARIANCE_DAYS = 14;

/**
 * The 14 IST days ending with (and including) `day`, as a half-open
 * [from, to) pair of instants for the API plus the first and last day for
 * labels. IST midnight is fixed at +05:30, so no locale or DST rule applies.
 * Null for anything that is not a YYYY-MM-DD day.
 */
export default function variancePeriod(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) return null;
  const start = Date.parse(`${day}T00:00:00+05:30`);
  if (!Number.isFinite(start)) return null;
  const fromMs = start - (VARIANCE_DAYS - 1) * DAY_MS;
  const toMs = start + DAY_MS;
  const firstDay = new Date(fromMs + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  return {
    from: new Date(fromMs).toISOString(),
    to: new Date(toMs).toISOString(),
    firstDay,
    lastDay: day,
  };
}
