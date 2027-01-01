/** What one toll crossing says about itself, in plain words. Pure: no React, no I/O. */
import { inr } from './tollsView';

export const NOT_KNOWN = 'Not known';
export const UNNAMED_PLAZA = 'Unnamed toll plaza';

const NOT_LISTED = 'This plaza is not in any published toll list';
const CLASS_UNKNOWN = 'The toll class of this truck is not known';
const REASONS = {
  NO_PUBLISHED_RATE: NOT_LISTED,
  NO_TOLL_PLACE: 'This crossing is not linked to a toll plaza on the map',
  NO_RATE_ON_FILE: 'The plaza is listed, but not with a rate for this truck class',
  NOT_YET_EFFECTIVE: 'The published rate starts after this crossing',
  ZERO_RATE: 'The published rate for this truck class is zero, so it is not used',
  RATE_CONFLICT: 'Published rates disagree for this plaza',
  VEHICLE_CLASS_UNKNOWN: CLASS_UNKNOWN,
  VEHICLE_GROUP_UNKNOWN: CLASS_UNKNOWN,
  NO_TOLL_CLASS_ON_VEHICLE: CLASS_UNKNOWN,
  RETURN_HISTORY_PENDING: 'Earlier crossings are still being checked for the return fare',
};

/** Why a crossing has no amount. A code we do not know is never explained by a guess. */
export const reasonText = (code) =>
  REASONS[code] || 'The amount for this crossing is not known yet';

const EVIDENCE = {
  ROAD_EDGE: 'The trip’s road passes through the toll booth',
  PLACE_ENGINE: 'The truck stopped at the toll plaza',
  GPS_PROXIMITY: 'GPS points near the toll plaza',
  MANUAL: 'Entered by a person',
};
export const evidenceText = (method) => EVIDENCE[method] || NOT_KNOWN;

const DRIVER_SOURCE = {
  USER: 'chosen by a person',
  ASSIGNMENT: 'from the driver assignment',
};
export const driverSourceText = (source) => DRIVER_SOURCE[source] || null;

export const CLASS_LABEL = {
  car: 'Car',
  lcv: 'LCV',
  bus: 'Bus / 2 axle',
  multiaxle: '3 axle',
  axle_4_6: '4–6 axle',
  axle_7_plus: '7+ axle',
  hcm: 'Heavy construction',
};
const CLASS_SOURCE = {
  AXLE_CLASS: 'from the axles on file',
  MODEL_GVW: 'from the truck model',
};

/** The toll class and what it was read from. `basis` is null when there is nothing to show. */
export function classFacts(tollClass) {
  if (!tollClass) return { label: NOT_KNOWN, basis: null };
  if (tollClass.source === 'CONFLICT')
    return { label: NOT_KNOWN, basis: `Our records disagree: ${tollClass.basis}` };
  const from = CLASS_SOURCE[tollClass.source];
  return {
    label: CLASS_LABEL[tollClass.group] || NOT_KNOWN,
    basis: [tollClass.basis, from].filter(Boolean).join(' · ') || null,
  };
}

/**
 * The known money of a group of charges. When none of them has an amount the
 * total is not known: it is never ₹0.
 */
export function knownAmount({ charges, knownInr, unknownPasses }) {
  if (!charges) return { text: '—', partial: false, unknown: false };
  if (unknownPasses >= charges) return { text: NOT_KNOWN, partial: false, unknown: true };
  return { text: inr(knownInr), partial: unknownPasses > 0, unknown: false };
}

/** One truck at one plaza at one time on one trip: it survives a recount, `_id` does not. */
export const crossingKey = (row) =>
  [row.vehicleId, row.tripId, new Date(row.crossedAt).getTime(), row.plazaKey].join('|');

/** The other crossings of the same trip, in the order they happened. */
export function sameTripCrossings(rows, row) {
  if (!row?.tripId) return [];
  const key = crossingKey(row);
  return rows
    .filter((other) => other.tripId === row.tripId && crossingKey(other) !== key)
    .sort((a, b) => new Date(a.crossedAt) - new Date(b.crossedAt));
}

/** How the amount of a crossing stands in the ledger, in one sentence. */
export function amountNote(row) {
  if (row.reconciled) return 'The accepted bill replaces this crossing estimate in the ledger';
  if (!Number.isFinite(row.amountInr)) return reasonText(row.unknownReason);
  return 'Estimate from the published rate. No bill has been matched yet';
}
