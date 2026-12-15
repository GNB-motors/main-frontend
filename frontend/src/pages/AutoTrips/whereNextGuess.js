import { formatEtaClock } from '../../lib/knownEta';
import { destinationName, evidence } from '../LiveTracking/whereNextModel';
import { etaHasPassed } from '../LiveTracking/etaPassed';
import { titleCasePlace } from './tripListModel';

/**
 * The trip list's line for an open trip with no assigned destination, from
 * the same where-next prediction Live Tracking shows:
 *   { text: "likely to Dalmia Salbani · ETA 1:03 PM", title: "seen 4 of 5 times …" }
 *
 * Null — the row keeps "on the way" — when the model is held (not yet
 * accurate enough to show), has no guess, or its ETA has already passed.
 * It is a guess, so the text says "likely"; it never reads like an assigned drop.
 */
export default function whereNextGuess(data, now = Date.now()) {
  if (!data || data.held === true) return null;
  const top = Array.isArray(data.destinations) ? data.destinations[0] : null;
  if (!top?.place) return null;
  const name = destinationName(top.place);
  if (/^Unnamed stop$/.test(name)) return null;
  if (etaHasPassed(top.eta, now)) return null;
  const clock = formatEtaClock(top.eta?.at);
  const why = evidence(top) || top.reason || null;
  return {
    text: `likely to ${titleCasePlace(name)}${clock ? ` · ETA ${clock}` : ''}`,
    title: `Best guess from this truck's past trips, not an assigned drop${why ? ` · ${why}` : ''}`,
  };
}
