import { isNum, toNum } from './placeGeometry.js';

/**
 * Sum of a field over the events that have it. An event with no value is
 * unknown, not zero: when some events exist and none carries the value the
 * total is null (shown as "—"), never ₹0 or 0 h.
 */
function knownSum(events, read) {
  const values = events
    .map(read)
    .filter((v) => v != null && v !== '' && Number.isFinite(Number(v)));
  if (events.length && !values.length) return null;
  return values.reduce((s, v) => s + Number(v), 0);
}

export function liveIdleTotals(live = []) {
  const excess = live.filter((e) => e.legitimacy === 'excess');
  return {
    count: live.length,
    excessCount: excess.length,
    rupees: knownSum(live, (e) => e.rupees),
    excessRupees: knownSum(excess, (e) => e.rupees),
  };
}

/** What a listed stop counts as. Anything over the limit is excess, except a refuel. */
export function idleVerdict(event) {
  if (event.legitimacy === 'excess') return 'Excess';
  return event.legitimacy === 'refuel' ? 'Refuel' : 'Not excess';
}

/** Does this stop or spot already have a place of its own (a known site or a zone)? */
export function inKnownPlace({ id, spotId, key, zoneName, zoneNames }) {
  const spot = String(spotId ?? id ?? key ?? '');
  return spot.startsWith('site:') || Boolean(zoneName) || Boolean(zoneNames?.length);
}

/** About 250 m — close enough that two idles are "the same spot". */
const IDLE_CELL_DEG = 0.0025;

/**
 * The spot id a lat/lng falls in, e.g. `idle:8945:35320`. The same grid math
 * `clusterIdleEvents` groups on, exported so a detail view can select the
 * events of one spot without re-deriving (and drifting from) the key.
 */
export function idleCellKey(lat, lng, cellDeg = IDLE_CELL_DEG) {
  const la = toNum(lat);
  const ln = toNum(lng);
  if (!isNum(la) || !isNum(ln)) return null;
  return `idle:${Math.round(la / cellDeg)}:${Math.round(ln / cellDeg)}`;
}

/**
 * Closed idle events grouped into spots, worst first by the money burned in
 * excess idling. The server says which spot a stop belongs to (`spotId`: one
 * per known site); a stop without one falls on a ~250 m grid.
 */
export function clusterIdleEvents(events = [], { cellDeg = IDLE_CELL_DEG } = {}) {
  const cells = new Map();
  for (const e of events) {
    const lat = toNum(e.lat);
    const lng = toNum(e.lng);
    if (!isNum(lat) || !isNum(lng)) continue;
    const key = e.spotId ?? idleCellKey(lat, lng, cellDeg);
    let c = cells.get(key);
    if (!c) {
      c = { key, latSum: 0, lngSum: 0, events: 0, minutes: 0, rupees: 0, excessRupees: 0 };
      c.trucks = new Set();
      c.zoneNames = new Set();
      c.placeName = null;
      c.lastAt = null;
      cells.set(key, c);
    }
    const rupees = Number(e.rupees) || 0;
    c.latSum += lat;
    c.lngSum += lng;
    c.events += 1;
    c.minutes += Number(e.durationMin) || 0;
    c.rupees += rupees;
    if (e.legitimacy === 'excess') c.excessRupees += rupees;
    if (e.registrationNumber) c.trucks.add(e.registrationNumber);
    if (e.zoneName) c.zoneNames.add(e.zoneName);
    c.placeName = c.placeName || e.placeName || null;
    const at = e.endAt || e.startAt;
    if (at && (!c.lastAt || at > c.lastAt)) c.lastAt = at;
  }
  return [...cells.values()]
    .map((c) => ({
      id: c.key,
      lat: c.latSum / c.events,
      lng: c.lngSum / c.events,
      events: c.events,
      hours: c.minutes / 60,
      rupees: c.rupees,
      excessRupees: c.excessRupees,
      excessShare: c.rupees > 0 ? c.excessRupees / c.rupees : 0,
      trucks: [...c.trucks].sort(),
      zoneNames: [...c.zoneNames],
      placeName: c.placeName || [...c.zoneNames][0] || null,
      lastAt: c.lastAt,
    }))
    .sort((a, b) => b.excessRupees - a.excessRupees || b.rupees - a.rupees);
}

export function idleHistoryTotals(events = []) {
  const minutes = knownSum(events, (e) => e.durationMin);
  return {
    events: events.length,
    hours: minutes == null ? null : minutes / 60,
    rupees: knownSum(events, (e) => e.rupees),
    excessRupees: knownSum(
      events.filter((e) => e.legitimacy === 'excess'),
      (e) => e.rupees,
    ),
  };
}
