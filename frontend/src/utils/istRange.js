import { toISTDateString, toISTTimeString } from './dateUtils';

/**
 * A chosen period whose ends may carry an hour, always on the Indian clock.
 *
 * Each end is one text that fits in a URL: `2026-12-23` is the whole day,
 * `2026-12-23T11:00` is that minute. A plain date therefore keeps meaning what
 * it always meant, and old links keep working.
 */

const MOMENT = /^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):([0-5]\d))?$/;
const DAY_MS = 86400000;
/** The hours that say "the whole day": they are never written down. */
export const DAY_START = '00:00';
export const DAY_END = '23:59';

const instant = (day, clock) => new Date(`${day}T${clock}+05:30`);

/** `2026-12-23T11:00` → { day, time }; null for anything that is not a real moment. */
export function readMoment(text) {
  const match = MOMENT.exec(text || '');
  if (!match) return null;
  const [, day, hour, minute] = match;
  const start = instant(day, '00:00:00');
  if (Number.isNaN(start.getTime()) || toISTDateString(start) !== day) return null;
  return { day, time: hour ? `${hour}:${minute}` : '' };
}

/** A day and an optional hour as one text; an hour that adds nothing is left out. */
export function joinMoment(day, time, wholeDayTime) {
  return !time || time === wholeDayTime ? day : `${day}T${time}`;
}

/** Any date a link may carry (an instant with a zone too) as one end of a period. */
export function toMoment(value, wholeDayTime) {
  if (typeof value === 'string' && readMoment(value)) return value;
  const day = value ? toISTDateString(value) : null;
  return day ? joinMoment(day, toISTTimeString(value).slice(0, 5), wholeDayTime) : null;
}

/** The first instant of a period, or null. */
export function momentStart(text) {
  const moment = readMoment(text);
  return moment ? instant(moment.day, `${moment.time || DAY_START}:00`) : null;
}

/** The last instant of a period: the chosen minute, or the last of that day. */
export function momentEnd(text) {
  const moment = readMoment(text);
  if (!moment) return null;
  return moment.time
    ? instant(moment.day, `${moment.time}:00`)
    : instant(moment.day, '23:59:59.999');
}

/** What is wrong with a period, in words for the picker; '' when it can be used. */
export function rangeProblem({ from, to }, { maxDays } = {}) {
  const start = momentStart(from);
  const end = momentEnd(to);
  if (!start || !end) return 'Pick a start and an end date.';
  if (end <= start) return 'The end must be after the start.';
  const firstDay = instant(readMoment(from).day, '00:00:00');
  const lastDay = instant(readMoment(to).day, '00:00:00');
  if (maxDays && lastDay - firstDay >= maxDays * DAY_MS)
    return `Choose up to ${maxDays} days, first and last day included.`;
  return '';
}

/** True when either end names an hour. */
export const hasTime = ({ from, to }) => Boolean(readMoment(from)?.time || readMoment(to)?.time);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const shortDay = (day, withYear) => {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`;
};

/**
 * "3 Oct – 9 Oct", "23 Dec 2026, 11:00 – 13:00", "22 Dec, 18:00 – 23 Dec, 09:00".
 * The year is left out while every day shown is in this year.
 */
export function rangeText({ from, to }, now = new Date()) {
  const start = readMoment(from);
  const end = readMoment(to);
  if (!start || !end) return '';
  const timed = hasTime({ from, to });
  const startTime = start.time || DAY_START;
  const endTime = end.time || DAY_END;
  if (start.day === end.day) {
    const day = shortDay(start.day, true);
    return timed ? `${day}, ${startTime} – ${endTime}` : day;
  }
  const thisYear = toISTDateString(now).slice(0, 4);
  const showYear = [start.day, end.day].some((day) => day.slice(0, 4) !== thisYear);
  const ends = [
    [start.day, startTime],
    [end.day, endTime],
  ].map(([day, time]) => `${shortDay(day, showYear)}${timed ? `, ${time}` : ''}`);
  return ends.join(' – ');
}
