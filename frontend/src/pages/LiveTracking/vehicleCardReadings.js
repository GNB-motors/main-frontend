import { DASH, formatKmh } from '../../utils/redesign/format';

const istDay = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short' });
const activityNames = { moving: 'Moving', stopped: 'Stopped', idling: 'Idling', idle: 'Idling' };

export function isToday(at, now = Date.now()) {
  const time = at ? new Date(at).getTime() : NaN;
  return Number.isFinite(time) && istDay.format(time) === istDay.format(now);
}

export function isWheelsEye(vehicle) {
  return vehicle?.provider === 'WHEELSEYE';
}

export function cardSpeed(vehicle) {
  const speed = vehicle?.speed;
  if (vehicle?.live === false || vehicle?.status === 'offline')
    return { text: DASH, estimated: false };
  if (Number.isFinite(speed) && speed >= 0) return { text: formatKmh(speed), estimated: false };
  const estimate = vehicle?.cardActivity?.speedKmh;
  return Number.isFinite(estimate) && estimate >= 0
    ? { text: formatKmh(estimate), estimated: true }
    : { text: DASH, estimated: false };
}

export function activityDuration(vehicle) {
  const label = activityNames[vehicle?.status];
  const since = vehicle?.cardActivity?.sinceAt;
  const reportedAt = vehicle?.lastFixAt;
  if (!label || !since || !reportedAt || vehicle.live === false) return null;
  const minutes = Math.floor((new Date(reportedAt) - new Date(since)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes === 0) return vehicle.cardActivity.atLeast ? null : `${label} for less than a minute`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const duration = hours
    ? `${hours} ${hours === 1 ? 'hr' : 'hrs'} : ${String(rest).padStart(2, '0')} min`
    : `${minutes} min`;
  return vehicle.cardActivity.atLeast
    ? `${label} for at least ${duration}`
    : `${label} since ${duration}`;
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
    fuelEfficiency: isWheelsEye(vehicle) ? null : (canToday.fuelEfficiency ?? null),
  };
}
