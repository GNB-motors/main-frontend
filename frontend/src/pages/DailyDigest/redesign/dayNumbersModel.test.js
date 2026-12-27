import { describe, expect, it } from 'vitest';
import { translate } from '../../../i18n/translate';
import DIGEST_COPY from './copy';
import { trendLines, tripsStateLine } from './dayNumbersModel';

const TREND = {
  trips: 7,
  km: 134,
  tripsPrev7Avg: 10.9,
  kmPrev7Avg: 197,
  tripsSameWeekdayAvg: 8,
  kmSameWeekdayAvg: 142,
  prevDays: 7,
  sameWeekdayDays: 2,
  dayOpen: false,
};
const FRIDAY = '2026-12-25';
const say = (trend, over = {}, lang = 'en') =>
  trendLines(trend, { day: FRIDAY, locale: 'en-IN', isToday: false, ...over }).map(([key, vars]) =>
    translate(DIGEST_COPY, lang, key, vars),
  );

describe('trendLines', () => {
  it('says how many days are behind each average', () => {
    expect(say(TREND)).toEqual([
      '7 trips. The average of the last 7 days is 10.9.',
      '134 km. The average of the last 7 days is 197 km.',
      'On the last 2 Fridays: 8 trips and 142 km on average.',
    ]);
  });

  it('does not compare a day that is still running with whole days', () => {
    expect(say({ ...TREND, trips: 3, km: 2, dayOpen: true })).toEqual([
      '3 trips started so far. A full day usually has 10.9.',
      '2 km counted so far. The comparison shows when the day is over.',
      'On the last 2 Fridays: 8 trips and 142 km on average.',
    ]);
  });

  it('an older server sends no day counts: the calendar says if the day is over', () => {
    const old = { ...TREND, prevDays: undefined, sameWeekdayDays: undefined, dayOpen: undefined };
    expect(say(old, { isToday: true })[0]).toMatch(/so far/);
    expect(say(old)).toEqual([
      '7 trips. The average of the last 7 days is 10.9.',
      '134 km. The average of the last 7 days is 197 km.',
      'On the last 4 Fridays: 8 trips and 142 km on average.',
    ]);
  });

  it('one earlier day is no average, and none is no comparison', () => {
    expect(say({ ...TREND, prevDays: 1, sameWeekdayDays: 1 })).toEqual([
      '7 trips. The day before had 10.9.',
      '134 km. The day before had 197 km.',
      'Last Friday: 8 trips and 142 km.',
    ]);
    expect(
      say({
        ...TREND,
        prevDays: 0,
        sameWeekdayDays: 0,
        tripsPrev7Avg: null,
        kmPrev7Avg: null,
        tripsSameWeekdayAvg: null,
        kmSameWeekdayAvg: null,
      }),
    ).toEqual(['7 trips. There are no earlier days to compare with yet.']);
  });

  it('never says that finished days are still being counted', () => {
    [false, true].forEach((isToday) =>
      expect(say({ ...TREND, kmAveragesPartial: true }, { isToday }).at(-1)).toBe(
        'Some trips have no km. Their distance was not measured.',
      ),
    );
  });

  it.each(['hinglish', 'hi', 'bn'])('fills every placeholder in %s', (lang) => {
    [TREND, { ...TREND, dayOpen: true }, { ...TREND, prevDays: 1, sameWeekdayDays: 1 }].forEach(
      (trend) => say(trend, {}, lang).forEach((text) => expect(text).not.toMatch(/[{}]/)),
    );
  });
});

describe('tripsStateLine', () => {
  const work = { openTrips: 6, reviewTrips: 1, completedTrips: 0 };

  it('says "today" only for today', () => {
    expect(tripsStateLine(work, true)).toEqual(['tripsState', { a: '6', b: '1', c: '0' }]);
    expect(tripsStateLine(work, false)[0]).toBe('tripsStateDay');
  });

  it('is left out when the trips were not counted', () => {
    expect(tripsStateLine({ trips: null }, true)).toBeNull();
  });
});
