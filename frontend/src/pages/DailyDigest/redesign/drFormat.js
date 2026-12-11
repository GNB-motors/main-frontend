/**
 * Numbers and dates for the Daily report. Digits stay 0–9 and grouping stays
 * Indian (10,66,500) in every language; dates use the language's month and
 * weekday names.
 */
const DASH = '—';
const finite = (v) => v != null && Number.isFinite(Number(v));

export const count = (v) => (finite(v) ? Math.round(Number(v)).toLocaleString('en-IN') : DASH);

export const inr = (v) => (finite(v) ? `₹${count(v)}` : DASH);

/** One decimal when it matters: 28.5 L, 677 km. */
export const decimal = (v) =>
  finite(v) ? (Math.round(Number(v) * 10) / 10).toLocaleString('en-IN') : DASH;

/** "+49%" / "−65%" — a real minus sign. */
export function pct(v) {
  if (!finite(v)) return DASH;
  const n = Math.round(Number(v));
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;
}

/** "1 h 0 min" / "44 min" from minutes. */
export function minutes(v) {
  if (!finite(v)) return DASH;
  const m = Math.round(Number(v));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}

const IST = 'Asia/Kolkata';

/** "Mon, 7 Dec 2026" in the app language. */
export function dayLabel(day, locale) {
  const date = new Date(`${day}T12:00:00+05:30`);
  if (!Number.isFinite(+date)) return day;
  return new Intl.DateTimeFormat(locale, {
    timeZone: IST,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** "7 Dec" in the app language. */
export function shortDay(value, locale) {
  const date = new Date(value);
  if (!Number.isFinite(+date)) return DASH;
  return new Intl.DateTimeFormat(locale, { timeZone: IST, day: 'numeric', month: 'short' }).format(
    date,
  );
}

/** "8 Dec, 8:00 am" in the app language. */
export function momentLabel(value, locale) {
  const date = new Date(value);
  if (!Number.isFinite(+date)) return null;
  return new Intl.DateTimeFormat(locale, {
    timeZone: IST,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
