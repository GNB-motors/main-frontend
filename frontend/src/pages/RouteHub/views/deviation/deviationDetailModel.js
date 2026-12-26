/**
 * deviationDetailModel — the detour detail, in the owner's words.
 *
 * The rules this file keeps:
 *
 * 1. The map draws the usual road, the trip as driven (Whole trip only), the
 *    part off the usual road, and where it left and came back. The legend
 *    names a layer only while it is drawn.
 * 2. When we have no usual road, the map says why, in a caption. It does
 *    not draw an empty layer.
 * 3. The stops while off the usual road are FACTS: where and for how long.
 *    Never a reason, never a judgement. Some drivers detour for bad
 *    reasons and some to earn more for their families; the screen shows
 *    the facts and the owner decides.
 * 4. A figure the server could not measure stays null. It is never turned
 *    into a zero, so the screen can print a dash instead of 0 km or ₹0.
 */

import { costKnown, extraKnown } from './deviationRules.js';

/** The caption shown when we cannot draw the usual road. */
export const NO_USUAL_ROAD_CAPTION =
  'Not judged — your trucks have used this road fewer than 2 times.';

/** The layer order, bottom to top. */
export const LAYER_ORDER = ['usualRoute', 'track', 'offRoute', 'exitRejoin'];

/** The word for the leg of the journey. */
function legWord(leg) {
  if (leg === 'LADEN') return 'a loaded run';
  if (leg === 'EMPTY' || leg === 'RETURN') return 'an empty run';
  if (leg === 'REPOSITION') return 'a plant-to-plant run';
  return 'a run';
}

/**
 * The header sentence for the detour.
 * "On a loaded run · FARAKKA AMBUJA PLANT → DANKUNI SIDING".
 * null when the block names no place: "On a run" alone says nothing.
 */
export function tripHeader(trip) {
  if (!trip) return null;
  const from = trip.pickupName || null;
  const to = trip.dropName || null;
  if (!from && !to) return null;
  return `On ${legWord(trip.leg)} · ${from ?? '—'} → ${to ?? '—'}`;
}

/**
 * The cost, as the product decides: an em dash when it is unknown, and
 * never a zero.
 */
export function costLabel(costInr) {
  if (costInr === null || costInr === undefined) return '—';
  const n = Math.round(Number(costInr));
  if (Number.isNaN(n)) return '—';
  return `₹${n.toLocaleString('en-IN')}`;
}

/**
 * The stops while the truck was off its usual road.
 * Each row is a fact: where, when, and for how long.
 */
export function stopsDuringRows(stops) {
  const list = Array.isArray(stops) ? stops : [];
  return list.map((stop) => ({
    key: `${stop.startAt}-${stop.endAt}`,
    placeName: stop.place?.name ?? null,
    startAt: stop.startAt,
    endAt: stop.endAt,
    durationMin: stop.durationMin ?? null,
    lat: stop.place?.lat ?? null,
    lng: stop.place?.lng ?? null,
  }));
}

/**
 * The whole detour detail, ready for the screen.
 *
 * `detail` is the new contract's payload; `row` is the release's feed row,
 * which is used when the new fields are not there yet.
 */
export function deviationDetailModel(detail, row = null) {
  const event = detail?.event || row || {};
  const geometry = detail?.roadEngine?.geometry ?? detail?.geometry ?? detail?.detour ?? null;

  const usualRoute =
    detail?.roadEngine?.usualRoute ??
    detail?.usualRoute ??
    detail?.corridor?.line?.map((p) => [p.lat, p.lng]) ??
    null;
  const offRoute = Array.isArray(geometry?.offRoute) ? geometry.offRoute : null;
  const exitPoint = geometry?.exitPoint ?? null;
  const rejoinPoint = geometry?.rejoinPoint ?? null;
  // Once the detail is here, no rejoin point means nobody saw it come back.
  const seenBack = !geometry || Boolean(rejoinPoint);
  // null/absent = the stops were never checked; [] = checked, none. The road-engine block cannot
  // say "unknown", so the event's own answer wins when it is there.
  const stops =
    detail && 'stopsDuring' in detail ? detail.stopsDuring : detail?.roadEngine?.stopsDuring;

  return {
    usualRoute,
    offRoute,
    exitPoint,
    rejoinPoint,
    hasUsualRoad: Array.isArray(usualRoute) && usualRoute.length > 1,
    noUsualRoadCaption: detail && !(usualRoute?.length > 1) ? NO_USUAL_ROAD_CAPTION : null,
    exitAt: exitPoint?.at ?? event.startedAt ?? null,
    rejoinAt: seenBack ? (rejoinPoint?.at ?? event.endedAt ?? null) : null,
    trip: detail?.trip ?? null,
    header: tripHeader(detail?.trip),
    stopsChecked: Array.isArray(stops),
    stopsDuring: stopsDuringRows(stops),
    cost: costLabel(event.estimatedExtraCostInr),
    costInr: event.estimatedExtraCostInr ?? null,
    costKnown: costKnown(event),
    extraKnown: extraKnown(event),
    durationMin: event.durationMin ?? null,
    maxOffKm: event.maxOffKm ?? null,
    extraKmEstimate: event.extraKmEstimate ?? null,
  };
}
