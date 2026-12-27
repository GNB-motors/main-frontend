/**
 * Pure logic behind the "Add to fleet" actions on /fleet-coverage — split out
 * of FleetCoveragePage.jsx so it can be unit tested without rendering the
 * connected page (this repo tests page logic as plain functions, not via
 * full component render — see e.g. mileageIntervalReportUtils.js).
 */

export const ADD_TO_FLEET_ROLES = ['OWNER', 'MANAGER'];

/**
 * A maker's portal sometimes has no registration at all ("NA"/blank). Such a
 * truck needs its real plate first: registrationNumber is unique on Vehicle, so
 * a second "NA" would collide with whichever one got created first.
 */
const PLACEHOLDER_REGS = new Set(['NA', 'N/A', 'NIL', 'NULL', 'NONE']);

export const isAddableRegistration = (reg) => {
  const r = String(reg || '')
    .trim()
    .toUpperCase();
  if (r === '' || PLACEHOLDER_REGS.has(r)) return false;
  // "TEMP", "TEMP-1": a truck still on a temporary number.
  if (r.startsWith('TEMP')) return false;
  // "-", "--", "0", "000": filler, not a plate.
  if (/^[-0]+$/.test(r)) return false;
  return true;
};

/** A maker's portal writes a literal "NA" (or nothing) for unknown fields; show a dash. */
export const displayValue = (value) => {
  const s = String(value ?? '').trim();
  if (s === '' || ['NA', 'N/A'].includes(s.toUpperCase())) return '—';
  return s;
};

/**
 * Truck -> the payload createVehiclesBulk / addVehicle expect. The VIN the
 * maker's portal lists is the truck's chassis number.
 */
export const toVehiclePayload = (truck) => ({
  registrationNumber: truck.registrationNumber,
  model: truck.model || undefined,
  manufacturer: truck.manufacturer || undefined,
  chassisNumber: truck.vin || undefined,
});
