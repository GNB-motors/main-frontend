import { formatNum } from '../../utils/formatters';
import { istDayString } from '../../utils/dateUtils';

/** Calendar-day age in IST, independent of elapsed hours or the browser's zone. */
export function telemetryDayLabel(asOf, now = new Date()) {
  const days = Math.round(
    (Date.parse(istDayString(now)) - Date.parse(istDayString(asOf))) / 86400000,
  );
  if (!Number.isFinite(days)) return 'Date unavailable';
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1) return `${days} days ago`;
  return days === -1 ? 'Tomorrow' : `In ${-days} days`;
}

export const FRESHNESS_LABEL = {
  RECENT: 'Recent',
  STALE: 'Stale',
  UNKNOWN: 'Freshness unknown',
  NO_DATA: 'No telemetry',
};

export function defFreshness(vehicle) {
  const reported = vehicle.freshness;
  const candidate = reported ? reported.asOf : vehicle.coverageTo;
  const asOf = candidate && Number.isFinite(new Date(candidate).getTime()) ? candidate : null;
  const status =
    vehicle.status === 'NO_DATA'
      ? 'NO_DATA'
      : FRESHNESS_LABEL[reported?.status]
        ? reported.status
        : 'UNKNOWN';
  return {
    status: !asOf && status !== 'NO_DATA' ? 'UNKNOWN' : status,
    asOf: status === 'NO_DATA' ? null : asOf,
  };
}

// A logged claim and no flags alone do not establish a measured assessment.
export function isDefVerified(vehicle) {
  const from = new Date(vehicle.coverageFrom || '').getTime();
  const to = new Date(vehicle.coverageTo || '').getTime();
  return (
    vehicle.claimsTracked === true &&
    vehicle.status === 'COMPLIANT' &&
    vehicle.flagCount === 0 &&
    defFreshness(vehicle).status === 'RECENT' &&
    Number.isFinite(from) &&
    Number.isFinite(to) &&
    to > from
  );
}

export const signedLitres = (v) =>
  v == null ? '—' : `${v > 0 ? '+' : ''}${formatNum(v, { decimals: 1 })} L`;

// Which freshness lane a vehicle sits in, for the top-of-page filter and the
// fresh-only headline totals. STALE/NO_DATA are their own lanes; RECENT and the
// rarer UNKNOWN both count as usable ("fresh") telemetry.
export function freshnessBucket(vehicle) {
  const s = defFreshness(vehicle).status;
  if (s === 'STALE') return 'stale';
  if (s === 'NO_DATA') return 'none';
  return 'fresh';
}

// Earliest coverage start and latest coverage end across the vehicles that have
// any telemetry — the real span behind the "(in window)" figures, which is a
// different length for every truck.
export function coverageRange(vehicles) {
  let from = null;
  let to = null;
  for (const v of vehicles || []) {
    if (v.coverageFrom && (!from || new Date(v.coverageFrom) < new Date(from)))
      from = v.coverageFrom;
    if (v.coverageTo && (!to || new Date(v.coverageTo) > new Date(to))) to = v.coverageTo;
  }
  return { from, to };
}

export function humanizeFlagType(type) {
  if (type === 'DEF_DRAIN_SENSOR') return 'Drain beyond burn';
  if (type === 'IMPOSSIBLE_CLAIM') return 'Impossible fill';
  if (type === 'NEGATIVE_BALANCE') return 'Unlogged burn';
  const s = String(type || 'Flag')
    .toLowerCase()
    .replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
