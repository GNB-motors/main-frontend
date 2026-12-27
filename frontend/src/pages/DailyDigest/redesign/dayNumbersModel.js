import { count, decimal } from './drFormat';

/**
 * The sentences under "The day in numbers", as [copy key, values] pairs: the
 * page picks the words in the app language.
 *
 * A day that is still running is not compared with whole days (half a day
 * always reads as a drop). An average says how many days are behind it: a
 * young organization has fewer than 7. An older server sends neither, then the
 * calendar decides and the averages are the 7 days and 4 weeks it always used.
 */

const known = (v) => v != null && Number.isFinite(Number(v));

export function isDayOpen(trend, isToday) {
  return trend?.dayOpen ?? Boolean(isToday);
}

const usualDays = (trend) => trend.prevDays ?? 7;

function weekdayName(day, locale) {
  const date = new Date(`${day}T12:00:00+05:30`);
  if (!Number.isFinite(+date)) return '';
  return new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Kolkata', weekday: 'long' }).format(
    date,
  );
}

function tripsLine(trend, open) {
  if (!known(trend.trips)) return null;
  const v = count(trend.trips);
  if (!known(trend.tripsPrev7Avg)) return ['tTripsOnly', { v }];
  const avg = decimal(trend.tripsPrev7Avg);
  if (open) return ['tTripsToday', { v, avg }];
  const n = usualDays(trend);
  return n === 1 ? ['tTripsOne', { v, avg }] : ['tTrips', { v, n, avg }];
}

function kmLine(trend, open) {
  if (!known(trend.km)) return null;
  const v = count(trend.km);
  if (open) return ['tKmToday', { v }];
  if (!known(trend.kmPrev7Avg)) return null;
  const avg = count(trend.kmPrev7Avg);
  const n = usualDays(trend);
  return n === 1 ? ['tKmOne', { v, avg }] : ['tKm', { v, n, avg }];
}

function weekdayLine(trend, day, locale) {
  const n = trend.sameWeekdayDays ?? 4;
  if (!known(trend.tripsSameWeekdayAvg) || !known(trend.kmSameWeekdayAvg) || n < 1) return null;
  const vars = {
    weekday: weekdayName(day, locale),
    t: decimal(trend.tripsSameWeekdayAvg),
    k: count(trend.kmSameWeekdayAvg),
  };
  return n === 1 ? ['tWeekdayOne', vars] : ['tWeekday', { n, ...vars }];
}

export function trendLines(trend, { day, locale, isToday }) {
  if (!trend) return [];
  const open = isDayOpen(trend, isToday);
  return [
    tripsLine(trend, open),
    kmLine(trend, open),
    weekdayLine(trend, day, locale),
    // The averages are of finished days, whatever day is open.
    trend.kmAveragesPartial ? ['kmPartialDay', null] : null,
  ].filter(Boolean);
}

/** Where the day's trips are now; null when the server did not count them. */
export function tripsStateLine(work, isToday) {
  if (![work?.openTrips, work?.reviewTrips, work?.completedTrips].every(known)) return null;
  return [
    isToday ? 'tripsState' : 'tripsStateDay',
    {
      a: count(work.openTrips),
      b: count(work.reviewTrips),
      c: count(work.completedTrips),
    },
  ];
}
