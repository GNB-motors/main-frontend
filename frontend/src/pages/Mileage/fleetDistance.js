const n = (v) => Number(v).toLocaleString('en-IN');

/**
 * The fleet's Distance card. Km of trucks without a working odometer are GPS
 * km, and km driven while a truck sent nothing are said apart, so the card
 * always matches the rows. An older backend sends the odometer figures only.
 */
export default function fleetDistance(summary) {
  const value = summary.distanceKm ?? summary.odometerKm ?? null;
  const gps = summary.gpsDistanceKm ?? 0;
  const frozen = summary.odometerFrozenTrucks ?? 0;
  const notes = [
    summary.silentKm >= 1 ? `+${n(summary.silentKm)} km while trucks were not reporting` : null,
    gps >= 1 && gps < value ? `${n(gps)} km of it by GPS` : null,
    summary.gpsKm != null && summary.gpsShare != null
      ? `GPS reads ${Math.round(summary.gpsShare * 100)}% of the odometer`
      : null,
  ].filter(Boolean);
  return {
    value,
    unit: value != null && gps >= value ? 'km · by GPS' : gps >= 1 ? 'km' : 'km · odometer',
    alert: frozen > 0 ? `${frozen} ${frozen === 1 ? 'odometer' : 'odometers'} not working` : null,
    note: notes.join(' · ') || 'No GPS distance in these dates',
  };
}
