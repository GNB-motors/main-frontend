import { DASH, formatDuration, formatKmh } from '../../utils/redesign/format';
import { formatAgoText } from './minutesAgoFormat';

const istDay = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short' });
const activityNames = { moving: 'Moving', stopped: 'Stopped', idling: 'Idling', idle: 'Idling' };

export function isToday(at, now = Date.now()) {
  const time = at ? new Date(at).getTime() : NaN;
  return Number.isFinite(time) && istDay.format(time) === istDay.format(now);
}

export const isOffline = (vehicle) => vehicle?.live === false || vehicle?.status === 'offline';

export function cardSpeed(vehicle) {
  const speed = vehicle?.speed;
  if (isOffline(vehicle)) return { text: DASH, estimated: false };
  if (Number.isFinite(speed) && speed >= 0) return { text: formatKmh(speed), estimated: false };
  const estimate = vehicle?.cardActivity?.speedKmh;
  return Number.isFinite(estimate) && estimate >= 0
    ? { text: formatKmh(estimate), estimated: true }
    : { text: DASH, estimated: false };
}

/** How long the truck has been in this state, up to its last report: "Moving for 9 min". */
export function activityDuration(vehicle) {
  const label = activityNames[vehicle?.status];
  const since = vehicle?.cardActivity?.sinceAt;
  const reportedAt = vehicle?.lastFixAt;
  if (!label || !since || !reportedAt || vehicle.live === false) return null;
  const minutes = Math.floor((new Date(reportedAt) - new Date(since)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  const { atLeast } = vehicle.cardActivity;
  if (minutes === 0) return atLeast ? null : `${label} for less than a minute`;
  return `${label} for ${atLeast ? 'at least ' : ''}${formatDuration(minutes)}`;
}

/**
 * The bottom line of every card: what the truck does, for how long, and how old
 * the report is. The age never goes away: it is the only sign that a card is old.
 */
export function activityLine(vehicle) {
  if (vehicle?.ago == null) return activityDuration(vehicle) ?? 'No update yet';
  const age = formatAgoText(vehicle.ago);
  const activity =
    activityDuration(vehicle) ?? (isOffline(vehicle) ? null : activityNames[vehicle.status]);
  return activity ? `${activity} · updated ${age}` : `Updated ${age}`;
}

export function todayReadings(vehicle, now = Date.now()) {
  const can = vehicle?.readings?.today;
  const gps = vehicle?.cardActivity?.today;
  const canToday = isToday(can?.dayStart, now) ? can : {};
  const gpsToday = isToday(gps?.dayStart, now) ? gps : {};
  return {
    distanceKm: canToday.distanceKm ?? gpsToday.distanceKm ?? null,
    distanceEstimated: canToday.distanceKm == null && gpsToday.distanceKm != null,
    idlingMin: canToday.idlingMin ?? gpsToday.idlingMin ?? null,
    idlingEstimated: canToday.idlingMin == null && gpsToday.idlingMin != null,
    stoppedMin: canToday.stoppedMin ?? gpsToday.stoppedMin ?? null,
    stoppedEstimated: canToday.stoppedMin == null && gpsToday.stoppedMin != null,
    engineHours: canToday.engineHours ?? null,
    // Key-on time of the day, for a box that does not count engine hours.
    engineOnMin: gpsToday.engineOnMin ?? null,
    fuelEfficiency: canToday.fuelEfficiency ?? null,
  };
}
