import { humanDateTime } from './mileageDates';

/**
 * One truck's days in words. Every day without data has a reason from the
 * server; the words here are for a truck owner.
 */

const km = (v) => `${Math.round(v).toLocaleString('en-IN')} km`;

const REASONS = {
  TODAY: 'No reading yet today',
  NOT_CONNECTED: 'The GPS box was not connected yet',
  PARKED: 'Parked: it stood in the same place before and after',
  LOGIN_EXPIRED: 'The login to the GPS provider had expired',
  PLAN_EXPIRED: 'The plan of this GPS box had run out',
  DEVICE_SILENT: 'The GPS box sent nothing',
};

/** Why a day has no data; null for a day that has some. */
export function dayReason(day) {
  if (!day || day.hasData) return null;
  if (day.reason === 'STOPPED_TOGETHER') {
    const others = day.otherTrucks > 0 ? `${day.otherTrucks} other trucks` : 'other trucks';
    return `Stopped on the same day as ${others}. Check the login or the plan.`;
  }
  return REASONS[day.reason] || 'No data';
}

const FUEL_NOTES = {
  PENDING: 'Diesel report not in yet',
  PARTIAL: 'Diesel report covers only part of the day, so it is left out',
  MISSING: 'No diesel report for this day',
};

/** What to know about a day's figures, one short line each. */
export function dayNotes(day, rangeFrom = null) {
  const notes = [];
  if (day.odometerFrozen) notes.push('Odometer not working, GPS km shown');
  if (day.silentKm >= 1 && day.silentFrom) {
    const since = humanDateTime(day.silentFrom);
    const least = day.silentSource === 'GPS' ? 'at least ' : '';
    // A silence that began before the dates is not in the total: part of it was driven earlier.
    const early = rangeFrom && new Date(day.silentFrom) < new Date(rangeFrom);
    notes.push(
      `+${least}${km(day.silentKm)} since ${since}, while it sent nothing${
        early ? ' (began before these dates, not in the total)' : ''
      }`,
    );
  }
  if (FUEL_NOTES[day.fuelState]) notes.push(FUEL_NOTES[day.fuelState]);
  return notes;
}

/** Diesel columns are shown only for a truck that sent diesel at least once. */
export function sendsDiesel(days) {
  return (days || []).some((day) => day.fuelL != null || day.fuelState != null);
}
