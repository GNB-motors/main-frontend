import { useState } from 'react';
import { TZDate } from 'react-day-picker';
import { Calendar } from '@/components/ui/calendar';
import { toISTDateString } from '../../utils/dateUtils';
import {
  DAY_END,
  DAY_START,
  joinMoment,
  rangeProblem,
  rangeText,
  readMoment,
} from '../../utils/istRange';
import './EventRange.css';

const IST = 'Asia/Kolkata';
const NARROW_PX = 640;

const dateOf = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new TZDate(y, m - 1, d, IST);
};

const narrowScreen = () => typeof window !== 'undefined' && window.innerWidth < NARROW_PX;

/** The calendar opens on the month before, so the second month is not all future days. */
const firstMonth = (today, months) => {
  const [y, m] = today.split('-').map(Number);
  return new TZDate(y, m - months, 1, IST);
};

function draftOf(value) {
  const from = readMoment(value?.from);
  const to = readMoment(value?.to);
  return {
    days: from && to ? { from: dateOf(from.day), to: dateOf(to.day) } : undefined,
    fromTime: from?.time || DAY_START,
    toTime: to?.time || DAY_END,
  };
}

/**
 * Days on a calendar and, when wanted, an hour for each end. Nothing changes
 * until Apply, so half a choice never reloads the page behind it. Pages with
 * day totals pass `withTimes={false}`: an hour would mean nothing there.
 */
export default function EventRangeCalendar({
  value,
  onApply,
  onCancel,
  maxDays,
  withTimes = true,
}) {
  const [draft, setDraft] = useState(() => draftOf(value));
  const today = toISTDateString(new Date());
  const months = narrowScreen() ? 1 : 2;
  const { days, fromTime, toTime } = draft;
  const chosen = days?.from
    ? {
        from: joinMoment(toISTDateString(days.from), fromTime, DAY_START),
        to: joinMoment(toISTDateString(days.to || days.from), toTime, DAY_END),
      }
    : null;
  const problem = chosen ? rangeProblem(chosen, { maxDays }) : '';

  return (
    <div className="er-custom">
      <Calendar
        mode="range"
        timeZone={IST}
        numberOfMonths={months}
        selected={days}
        onSelect={(next) => setDraft((prev) => ({ ...prev, days: next }))}
        defaultMonth={days?.from || firstMonth(today, months)}
        endMonth={dateOf(today)}
        disabled={{ after: dateOf(today) }}
        weekStartsOn={1}
      />
      {withTimes ? (
        <div className="er-times">
          <label>
            From time
            <input
              type="time"
              aria-label="From time"
              value={fromTime}
              onChange={(event) => setDraft((prev) => ({ ...prev, fromTime: event.target.value }))}
            />
          </label>
          <label>
            To time
            <input
              type="time"
              aria-label="To time"
              value={toTime}
              onChange={(event) => setDraft((prev) => ({ ...prev, toTime: event.target.value }))}
            />
          </label>
          <span>Indian time</span>
        </div>
      ) : null}
      <div className="er-foot">
        <span className={problem ? 'er-problem' : 'er-draft'} role={problem ? 'alert' : undefined}>
          {problem || (chosen ? rangeText(chosen) : 'Pick a start date, then an end date')}
        </span>
        <button type="button" className="er-btn" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="er-btn er-btn--primary"
          disabled={!chosen || Boolean(problem)}
          onClick={() => onApply(chosen)}
        >
          Apply
        </button>
      </div>
    </div>
  );
}
