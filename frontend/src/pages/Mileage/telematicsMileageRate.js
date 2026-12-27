/**
 * The truck's km/L: by the odometer when it has one, else by GPS km ("≈").
 * Null when the truck sends no diesel or no distance for the same days.
 */
export default function telematicsMileageRate(row = {}) {
  if (row.kmPerL != null) return { value: row.kmPerL, approx: false };
  if (row.gpsKmPerL != null) return { value: row.gpsKmPerL, approx: true };
  return { value: null, approx: false };
}
