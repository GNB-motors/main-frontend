import telematicsDistanceCheck from './telematicsDistanceCheck';

const km = (v) => `${Math.round(v).toLocaleString('en-IN')} km`;
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

/**
 * How one truck's distance reads: the km, whether they are GPS km (shown with
 * "≈"), and what the reader should know about them. The first note fits in the
 * cell, the others go in its tooltip. An older backend sends the odometer only.
 */
export default function telematicsDistance(row = {}) {
  const value = row.distanceKm ?? row.odometerKm ?? null;
  const frozenDays = row.odometerFrozenDays ?? 0;
  const notes = [];
  if (frozenDays > 0) {
    notes.push({
      text: 'odometer not working',
      detail: `The odometer stood still on ${days(frozenDays)} the truck drove. GPS km are used.`,
      warn: true,
    });
  }
  if (row.silentKm >= 1) {
    notes.push({
      text: `+${km(row.silentKm)} not reported`,
      detail: `${km(row.silentKm)} more were driven while the truck sent nothing for over a day.`,
    });
  }
  if (row.emptyDays > 0 && row.hasData) {
    notes.push({
      text: `no data on ${days(row.emptyDays)}`,
      detail: `No data on ${days(row.emptyDays)}. Open the truck to see why.`,
    });
  }
  const check = frozenDays > 0 ? { flagged: false } : telematicsDistanceCheck(row);
  if (check.flagged) notes.push({ text: 'check', detail: check.text, warn: true });
  return { value, approx: row.distanceSource === 'GPS', notes };
}
