import { coordsLabel, hoursLabel } from '../PlaceHub/model/placeLabels';
import { idlingDuration } from './idlingDuration.js';
import { spotIdOf, spotName } from './idlingText.js';

/** The rows of the spots table: names, search, sorting and one line per truck. */

/** Rounded to about 11 m, so a centroid that shifts is looked up again. */
export function coordKeyFor(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

const resolvedOf = (spot, names) => {
  const key = coordKeyFor(spot?.lat, spot?.lng);
  return key ? names[key] : null;
};

export function displaySpotName(spot, names = {}) {
  return (
    spot?.placeName || spot?.zoneNames?.[0] || resolvedOf(spot, names)?.label || spotName(spot)
  );
}

export function displaySpotSub(spot, names = {}) {
  return resolvedOf(spot, names)?.sub || coordsLabel(spot.lat, spot.lng);
}

/**
 * Did an engine reading back any of the time here? When only the key signal
 * spoke, or nothing did, the excess is not zero: it was not measured.
 */
export function spotMeasured(spot) {
  if (spot.allIdleHours == null || spot.allIdleHours > 0) return true;
  return !(spot.ignitionHours > 0 || spot.unverifiedHours > 0);
}

/** Each spot with its own stops and their duration split. */
export function timedSpots(spots, history) {
  const bySpot = new Map();
  for (const event of history) {
    const id = spotIdOf(event);
    if (!bySpot.has(id)) bySpot.set(id, []);
    bySpot.get(id).push(event);
  }
  return spots.map((spot) => {
    const stops = bySpot.get(spot.id) || [];
    const duration = idlingDuration(stops);
    return {
      ...spot,
      stops,
      duration,
      durationShare: duration.excessShare,
      measured: spotMeasured(spot),
    };
  });
}

function matchesSearch(spot, q, names) {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [
    displaySpotName(spot, names),
    resolvedOf(spot, names)?.sub || '',
    coordsLabel(spot.lat, spot.lng),
    ...(spot.trucks || []),
  ].some((text) => text.toLowerCase().includes(needle));
}

/** Long enough by either clock: a key-on spot is not hidden for having no engine time. */
export function filterSpots(rows, { minHours = 0, q = '', names = {} }) {
  return rows.filter(
    (s) => Math.max(s.hours || 0, s.ignitionHours || 0) >= minHours && matchesSearch(s, q, names),
  );
}

/** What a column sorts on. null = not measured: always at the end. */
const SORT_VALUE = {
  hours: (s) => (s.measured ? s.hours : null),
  keyOn: (s) => (s.ignitionHours > 0 ? s.ignitionHours : null),
  durationShare: (s) => s.durationShare,
  events: (s) => s.events,
  trucks: (s) => s.trucks.length,
  excessRupees: (s) => (s.measured ? s.excessRupees : null),
};

export function sortSpots(rows, { sortBy, sortOrder, names = {} }) {
  const dir = sortOrder === 'asc' ? 1 : -1;
  if (sortBy === 'location') {
    const name = (s) => displaySpotName(s, names);
    return [...rows].sort((a, b) => name(a).localeCompare(name(b)) * dir);
  }
  const value = SORT_VALUE[sortBy] || SORT_VALUE.excessRupees;
  // Equal rows, and rows nobody measured, go by their key-on time.
  const byKeyOn = (a, b) => (b.ignitionHours || 0) - (a.ignitionHours || 0);
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x == null || y == null) return (x == null) - (y == null) || byKeyOn(a, b);
    return (x - y) * dir || byKeyOn(a, b);
  });
}

/**
 * A header click turns the order around and never switches sorting off: from
 * "high first" the third state looked like a dead click. Numbers start high.
 */
export function nextSpotSort(current, key) {
  if (current.sortBy === key)
    return { sortBy: key, sortOrder: current.sortOrder === 'desc' ? 'asc' : 'desc' };
  return { sortBy: key, sortOrder: key === 'location' ? 'asc' : 'desc' };
}

const minutesOf = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** One line per truck of a spot; each kind of time in its own column, never added up. */
export function trucksOfSpot(events) {
  const byTruck = new Map();
  for (const e of events) {
    const reg = e.registrationNumber;
    if (!reg) continue;
    if (!byTruck.has(reg))
      byTruck.set(reg, { reg, stops: 0, excessMin: 0, otherMin: 0, keyOnMin: 0, unverifiedMin: 0 });
    const row = byTruck.get(reg);
    row.stops += 1;
    if (e.durationBasis === 'IGNITION') row.keyOnMin += minutesOf(e.ignitionMin ?? e.durationMin);
    else if (e.consumptionBasis === 'UNKNOWN') row.unverifiedMin += minutesOf(e.unverifiedMinutes);
    else if (e.legitimacy === 'excess') row.excessMin += minutesOf(e.durationMin);
    else row.otherMin += minutesOf(e.durationMin);
  }
  return [...byTruck.values()].sort(
    (a, b) => b.excessMin - a.excessMin || b.keyOnMin - a.keyOnMin || a.reg.localeCompare(b.reg),
  );
}

/** "1.2 h excess, 12 min key on": each kind of time named, never one sum. */
export function truckTimes(row) {
  const parts = [
    [row.excessMin, 'excess'],
    [row.otherMin, 'short or refuel'],
    [row.keyOnMin, 'key on'],
    [row.unverifiedMin, 'not checked'],
  ].filter(([minutes]) => minutes > 0);
  return (
    parts.map(([minutes, kind]) => `${hoursLabel(minutes / 60)} ${kind}`).join(', ') ||
    'No time recorded'
  );
}

export const truckLine = (row) => `${row.reg}: ${truckTimes(row)}`;
