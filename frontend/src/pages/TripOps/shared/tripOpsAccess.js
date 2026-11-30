/**
 * Who sees Trip Operations (owner decision, 29 Nov 2026): whoever sees Trips.
 *
 * The frontend does not gate loads, costs, downtime or GST on separate org
 * flags: every Trip Operations page, tab and column shows to anyone with trip
 * access. A route the server does not serve yet answers 404, and its own card
 * says it is not available yet (shared/OpsUnavailable.jsx, shared/opsErrors.js).
 *
 * The four keys stay named here so turning one back into a real org flag is
 * a one-line change: read it from useFeatureFlags().isEnabled instead.
 */
const TRIP_OPS_PARTS = Object.freeze([
  'tripLoads',
  'tripCosts',
  'vehicleDowntime',
  'gstIntegration',
]);

/** Same signature as useFeatureFlags().isEnabled, for the Trip Operations parts. */
export function tripOpsOn(key) {
  return TRIP_OPS_PARTS.includes(key);
}
