import { formatInIST, istDayString, istWallClockToISO, shiftDay } from '../../utils/dateUtils';

const HOUR_MS = 60 * 60 * 1000;

/** The two limits of a trail-only link. The server checks the same ones. */
export const TRAIL_MAX_HOURS = 24;
export const TRAIL_ENDS_BEFORE_NOW_MINUTES = 15;

/** "What to share", in the order the dialog shows it. */
export const SHARE_CHOICES = [
  { key: 'LIVE', label: 'Live location only' },
  { key: 'BOTH_6', label: 'Live location and last 6 hours' },
  { key: 'BOTH_24', label: 'Live location and last 24 hours' },
  { key: 'TRAIL', label: 'Trail only, past hours' },
];

/** A fresh dialog: live with 6 hours of trail for 7 days, and yesterday ready as the past window. */
export function newShareDialog(plate, now = new Date()) {
  const yesterday = shiftDay(istDayString(now), -1);
  return {
    plate,
    ttlDays: 7,
    show: 'BOTH_6',
    from: `${yesterday}T00:00`,
    to: `${yesterday}T23:59`,
    url: '',
    error: '',
    noTrailPoints: false,
  };
}

/** Why this past window cannot be shared, in one sentence. null when it can. */
export function trailWindowProblem({ from, to }, now = new Date()) {
  const start = Date.parse(istWallClockToISO(from) || '');
  const end = Date.parse(istWallClockToISO(to) || '');
  if (Number.isNaN(start) || Number.isNaN(end)) return 'Choose a start and an end time.';
  if (start >= end) return 'The start must be before the end.';
  if (end - start > TRAIL_MAX_HOURS * HOUR_MS) {
    return `A trail can be at most ${TRAIL_MAX_HOURS} hours long.`;
  }
  if (end > now.getTime() - TRAIL_ENDS_BEFORE_NOW_MINUTES * 60 * 1000) {
    return `The trail must end at least ${TRAIL_ENDS_BEFORE_NOW_MINUTES} minutes ago.`;
  }
  return null;
}

/** The dialog's choice as the API's `options`. */
export function shareOptionsOf({ show, from, to }) {
  if (show === 'TRAIL') {
    return { mode: 'TRAIL', from: istWallClockToISO(from), to: istWallClockToISO(to) };
  }
  if (show === 'LIVE') return { mode: 'LIVE' };
  return { mode: 'BOTH', trailHours: show === 'BOTH_24' ? 24 : 6 };
}

/** "3 Oct, 6:00 am to 4:30 pm", with the second date only when the day changes. */
export function windowText(from, to) {
  const start = formatInIST(from, 'D MMM, h:mm a');
  const end = formatInIST(to, 'D MMM, h:mm a');
  if (!start || !end) return null;
  const sameDay = istDayString(from) === istDayString(to);
  return `${start} to ${sameDay ? formatInIST(to, 'h:mm a') : end}`;
}

/** What an existing link shows, in the words of the dialog. */
export function sharedText(options) {
  if (options?.mode === 'TRAIL') {
    const window = windowText(options.from, options.to);
    return window ? `Trail only, ${window}` : 'Trail only';
  }
  const hours = options?.trailHours;
  return hours > 0 ? `Live location and last ${hours} hours` : 'Live location only';
}
