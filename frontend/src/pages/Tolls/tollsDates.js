import { hubRangeFromParams } from '../Mileage/mileageDates';
import { shiftDay } from '../../utils/dateUtils';

const isDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

function monthRange(month) {
  const first = `${month}-01`;
  const next = new Date(`${first}T00:00:00.000Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { from: first, to: shiftDay(next.toISOString().slice(0, 10), -1) };
}

/** Keep existing month links; new selections use Mileage's presets or any past dates. */
export function tollDateSelection(params, now = new Date()) {
  const from = params.get('from');
  const to = params.get('to');
  if (isDay(from) && isDay(to) && from <= to) return hubRangeFromParams(params, now);
  const month = params.get('month');
  if (!params.has('dates') && /^\d{4}-(0[1-9]|1[0-2])$/.test(month || ''))
    return { preset: null, range: monthRange(month) };
  const clean = new URLSearchParams(params);
  clean.delete('from');
  clean.delete('to');
  return hubRangeFromParams(clean, now);
}

/** Whole-month links remain compatible with the existing month API. */
export function tollDateParams(range) {
  const month = range.from.slice(0, 7);
  const whole = monthRange(month);
  return range.from === whole.from && range.to === whole.to ? { month } : range;
}
