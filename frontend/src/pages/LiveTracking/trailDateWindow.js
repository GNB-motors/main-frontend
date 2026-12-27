import { hasTime, momentEnd, momentStart, rangeText, readMoment } from '../../utils/istRange';

/** Road geometry accepts at most eight days per request, including both dates. */
export const MAX_TRAIL_DAYS = 8;
const DAY_MS = 86400000;
const IST_OFFSET_MS = 19800000;

function today(now = new Date()) {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** The calendar day of one end; an end may also name an hour. */
function dayOf(moment) {
  const day = readMoment(moment)?.day;
  if (!day) throw new Error('Choose a valid trail date.');
  return day;
}

function resolve(selection = { period: 'today' }, now = new Date()) {
  const current = today(now);
  const startDate =
    selection.period === 'custom'
      ? selection.startDate
      : selection.period === 'yesterday'
        ? today(new Date(now.getTime() - DAY_MS))
        : current;
  const endDate = selection.period === 'custom' ? selection.endDate : startDate;
  const [startDay, endDay] = [dayOf(startDate), dayOf(endDate)];
  const start = momentStart(startDate);
  const end = momentEnd(endDate);
  if (end <= start) throw new Error('End date must be on or after start date.');
  if (endDay > current || start > now) throw new Error('Choose today or an earlier date.');
  if (momentStart(endDay) - momentStart(startDay) >= MAX_TRAIL_DAYS * DAY_MS)
    throw new Error(`Choose a range of up to ${MAX_TRAIL_DAYS} days.`);
  return {
    from: start.toISOString(),
    to: new Date(Math.min(now.getTime(), end.getTime())).toISOString(),
  };
}

function label(selection, now = new Date()) {
  const chosen = { from: selection.startDate, to: selection.endDate };
  if (selection.period === 'custom' && hasTime(chosen)) return rangeText(chosen, now);
  const { from, to } = resolve(selection, now);
  const format = (date) =>
    new Date(date).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  return today(new Date(from)) === today(new Date(to))
    ? format(from)
    : `${format(from)} – ${format(to)}`;
}

function key(selection) {
  return `${selection.period}:${selection.startDate ?? ''}:${selection.endDate ?? ''}`;
}

export default { today, resolve, label, key };
