import { formatIst } from '../../../../utils/redesign/format';
import { haversineKm } from '../../routeHubFormat';

/**
 * A truck that reported its position all day without going anywhere is a real
 * answer, not a broken measurement. These helpers keep the two apart so the
 * screen can say it in words instead of leaving a bare "0 km" behind, which
 * reads like a sensor that broke.
 */

/** The plain-words answer for a vehicle that never moved in the selected window. */
export const NO_MOVEMENT = 'No movement in this period';

/** A parked truck stays this close to its first fix: the trail's own standstill limit. */
const PARKED_KM = 0.3;
/** Below this a speed reading is GPS noise; the live map draws the same line. */
const PARKED_KMH = 3;

/** How far the truck ever got from where the range began. */
function reachKm(fixes) {
  return (fixes || []).reduce((far, fix) => Math.max(far, haversineKm(fixes[0].ll, fix.ll)), 0);
}

/**
 * True when the truck never got away from its first fix and never showed a
 * driving speed. The summed distance cannot tell: a parked truck's fixes
 * wander a few metres each time, and over a day that adds up to a drive.
 *
 * An UNKNOWN distance is not "no movement" — that is a missing measurement and
 * has to be labelled as one, never as a vehicle that stood still. Neither is a
 * single fix: it says where the truck was, not that it stayed there.
 */
export function isNoMovement(trip) {
  if (
    !trip ||
    trip.km == null ||
    trip.km === '' ||
    !Number.isFinite(Number(trip.km)) ||
    trip.fixes?.length === 1
  ) {
    return false;
  }
  if (trip.peak > PARKED_KMH) return false;
  return reachKm(trip.fixes) <= PARKED_KM;
}

/**
 * What the trip log says above its events when there is no drive to replay:
 * where the truck was parked, or that there is only one position. Null for a
 * drive.
 */
export function movementNote(trip, placeName = null) {
  const fixes = trip?.fixes ?? [];
  const at = (fix) => formatIst(fix.at, { withDate: true });
  if (fixes.length === 1)
    return `Only one position in this range, on ${at(fixes[0])}. One position cannot show a route.`;
  if (!isNoMovement(trip)) return null;
  if (!fixes.length) return `${NO_MOVEMENT}.`;
  const metres = Math.ceil((reachKm(fixes) * 1000) / 10) * 10;
  const spread = metres ? `all within ${metres} m` : 'all at the same spot';
  return `Parked${placeName ? ` at ${placeName}` : ''} from ${at(fixes[0])} to ${at(
    fixes[fixes.length - 1],
  )}: ${fixes.length} fixes, ${spread}.`;
}

export default isNoMovement;
