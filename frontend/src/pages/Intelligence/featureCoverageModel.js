/** Catalogue API routes describe data sources. Only known frontend destinations become links. */
const DESTINATIONS = [
  ['/api/driving-dna', '/driving-dna'],
  ['/api/refuel-advisory', '/live-tracking'],
  ['/api/optimal-speed', '/route-hub?tab=optimal-speed'],
  ['/api/hotspots', '/fuel-checks'],
  ['/api/fuel-integrity', '/fuel-integrity'],
  ['/api/fleet-view/bills', '/mileage'],
  ['/api/kaaran/pumps', '/mileage'],
  ['/api/tolls', '/tolls'],
  ['/api/route-tolls', '/tolls'],
  ['/api/def-ledger', '/def-ledger'],
  ['/api/adblue-logs', '/def-ledger/log'],
  ['/api/fuel-comparison', '/mileage'],
  ['/api/fuel-model', '/fuel-checks'],
  ['/api/performance', '/intelligence?tab=perfVehicles'],
  ['/api/intelligence/cruise', '/intelligence?tab=cruise'],
  ['/api/intelligence/instances?kind=gear', '/intelligence?tab=cruise'],
  ['/api/idling', '/idling'],
  ['/api/overspeed', '/intelligence?tab=overspeed'],
  ['/api/auto-trips', '/auto-trips'],
  ['/api/ops/v1/loads', '/auto-trips'],
  ['/api/ops/v1/costs', '/trip-ops/costs'],
  ['/api/ops/v1/downtime', '/trip-ops/downtime'],
  ['/api/ops/v1/gst', '/trip-ops/eway-bills'],
  ['/api/owner-value', '/digest'],
  ['/api/places', '/place-hub'],
  ['/api/place', '/place-hub'],
  ['/api/route-deviation', '/route-hub?tab=deviation'],
  ['/api/place-intelligence/routes', '/route-hub'],
  ['/api/alert-inbox', '/alert-inbox'],
  ['/api/alert-inbox', '/alert-inbox'],
];
export function featureDestination(feature) {
  for (const route of feature.routes || []) {
    const found = DESTINATIONS.find(
      ([prefix]) =>
        route === prefix || route.startsWith(prefix + '/') || route.startsWith(prefix + '?'),
    );
    if (found) return found[1];
  }
  return null;
}
export function coverageRows(home) {
  const seen = new Set();
  return (home?.groups || [])
    .flatMap((group) =>
      (group.features || []).map((feature) => ({
        ...feature,
        question: group.ownerQuestion || group.question || feature.ownerQuestion || 'Other',
      })),
    )
    .filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
}
export function coverageState(row) {
  if (row.reasonHidden) return { key: 'attention', label: 'Needs attention', tone: 'warn' };
  if (typeof row.coverage?.have !== 'number' || !Number.isFinite(row.coverage.have))
    return { key: 'unknown', label: 'Not counted', tone: 'neutral' };
  return row.coverage.have > 0
    ? { key: 'recent', label: 'Recent data', tone: 'ok' }
    : { key: 'quiet', label: 'No recent data', tone: 'neutral' };
}
