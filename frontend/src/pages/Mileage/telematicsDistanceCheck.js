const MIN_KM = 30; // below this, a few metres of GPS noise is a large share
const LOW = 0.75; // GPS joins fixes minutes apart, so it reads ~8% short normally
const HIGH = 1.15;

/** Whether a truck's GPS and odometer distances disagree enough to check one of them. */
export default function telematicsDistanceCheck({ odometerKm, gpsKm }) {
  if (!(odometerKm >= MIN_KM) || !(gpsKm >= 0)) return { flagged: false, text: null };
  const ratio = gpsKm / odometerKm;
  if (ratio >= LOW && ratio <= HIGH) return { flagged: false, text: null };
  return {
    flagged: true,
    text: `GPS and odometer differ by ${Math.round(Math.abs(1 - ratio) * 100)}%`,
  };
}
