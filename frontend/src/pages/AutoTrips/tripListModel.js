/**
 * The Trips list, as pure functions: place names, where each trip ended up, the
 * KPI strip and the "needs your answer" breakdown. No React, no I/O.
 */
import { toDate } from './autoTripFormat';
import { formatNum } from '../../utils/formatters';
import { measured, isKnown } from '../TripOps/shared/opsFormat';

const countOf = (counts, status) =>
  Number.isFinite(counts?.[status]) ? Math.max(0, counts[status]) : 0;

/** Rejected/superseded detections and overlapping view counts are not trips. */
export const actualTripCount = (counts) =>
  ['OPEN', 'COMPLETE', 'CONFIRMED', 'NEEDS_REVIEW'].reduce(
    (sum, status) => sum + countOf(counts, status),
    0,
  );

/** Confirmation verifies a delivery; it does not remove it from delivered trips. */
export const deliveredTripCount = (counts) =>
  countOf(counts, 'COMPLETE') + countOf(counts, 'CONFIRMED');

// ─── Place names ─────────────────────────────────────────────────────────────

/** Short words that read as words, not codes, when they come in capitals. */
const SMALL_WORDS = new Set(['of', 'the', 'and', 'at', 'in', 'on', 'to', 'by', 'near']);
/** Words that are real words even though they are three letters long. */
const SHORT_WORDS = new Set(['new', 'old', 'big', 'gate', 'the', 'ltd', 'pvt']);

/**
 * "AMBUJA DHULAGOR" → "Ambuja Dhulagor"; "JK BUXAR" → "JK Buxar"; "DALMIA OCL" →
 * "Dalmia OCL". Only a name written all in capitals is changed: a name a person
 * typed in mixed case ("UltraTech Cement Hooghly") is theirs and stays as it is.
 * Words of three letters or fewer stay in capitals (plant codes: JK, JSW, OCL, NH).
 */
export function titleCasePlace(name) {
  if (name == null) return '';
  const text = String(name).trim();
  if (!text || text !== text.toUpperCase() || !/[A-Z]/.test(text)) return text;
  return text
    .split(/(\s+|-|\/|\(|\))/)
    .map((part, index) => {
      if (!/[A-Z]/.test(part)) return part;
      const lower = part.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      if (part.length <= 3 && !SHORT_WORDS.has(lower)) return part;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join('');
}

// ─── Where the trip ended up ────────────────────────────────────────────────

/**
 * The destination half of the route, as { text, title, state }:
 *   state 'reached'  – a named drop (text is the place, title-cased)
 *   state 'unnamed'  – a drop place we have no name for
 *   state 'guessed'  – the drop was guessed from where the truck turned round
 *   state 'missing'  – no drop found before the truck was back at a plant
 *   state 'moving'   – still on the way
 * `title` keeps the place's own spelling for the tooltip.
 */
export function destinationOf(trip) {
  // autotrip-3 weighs every stop and picks the main drop, so that is the
  // destination. Other engines store the FIRST drop there: the last one is the end.
  const picked = trip?.algoVersion === 'autotrip-3';
  const extraDrops = (!picked && trip?.extraDrops) || [];
  const drop = extraDrops.at(-1) ?? trip?.drop ?? null;
  const flags = trip?.flags || [];
  if (trip?.status === 'OPEN' && !drop?.arrivedAt) {
    // A trip that stayed open past the limit is stale, not on its way: there is
    // no ETA to show for it.
    if (flags.includes('STALE_OPEN')) {
      return { text: 'stale, no drop yet', title: null, state: 'missing' };
    }
    return { text: 'on the way', title: null, state: 'moving' };
  }
  if (
    (!extraDrops.length && flags.includes('DROP_UNKNOWN')) ||
    drop?.source === 'UNKNOWN' ||
    !drop
  ) {
    return { text: 'drop not found', title: null, state: 'missing' };
  }
  // The backend sends a label for a place it cannot name; a real name always wins.
  const name = drop.name || drop.label || (drop.areaName ? `${drop.areaName} area` : null);
  if (
    (!extraDrops.length && flags.includes('DROP_INFERRED')) ||
    drop.source === 'INFERRED_TURNAROUND'
  ) {
    // The drop was inferred, so it needs a person to confirm it. The row says
    // so rather than calling the place a guess.
    return name
      ? { text: `${titleCasePlace(name)} (inferred)`, title: name, state: 'guessed' }
      : { text: 'inferred, needs your answer', title: null, state: 'guessed' };
  }
  if (!name) return { text: 'unnamed drop place', title: null, state: 'unnamed' };
  return { text: titleCasePlace(name), title: name, state: 'reached' };
}

// ─── Numbers on a row ────────────────────────────────────────────────────────

/** The loaded run's km: the odometer when the truck has one, else the GPS path. */
export const loadedKm = (trip) => trip?.km?.ladenOdo ?? trip?.km?.laden ?? null;

/** Minutes from leaving the plant to the last drop (transit time when that is all we have). */
export const loadedMin = (trip) => trip?.durations?.ladenMin ?? trip?.durations?.transitMin ?? null;

/** A completed trip with a measured zero or implausibly short, long run needs review. */
export function isShortCompletedRun(trip) {
  const km = loadedKm(trip);
  const minutes = loadedMin(trip);
  return (
    ['COMPLETE', 'DELIVERED'].includes(trip?.status) &&
    !trip?.kmPartial &&
    km != null &&
    (km === 0 || (km < 10 && minutes != null && minutes >= 360))
  );
}

/** Minutes since a truck still on the road left the plant; null for any other trip. */
export function minutesOnRoad(trip, now = new Date()) {
  if (trip?.status !== 'OPEN' || trip?.drop?.arrivedAt) return null;
  const left = toDate(trip?.pickup?.departedAt);
  if (!left) return null;
  const min = (now.getTime() - left.getTime()) / 60000;
  return min >= 0 ? min : null;
}

/** "3 h 5 min", "14 h", "2 d 4 h" — compact enough for one table cell. */
export function shortDuration(min) {
  if (min == null || Number.isNaN(Number(min))) return null;
  const total = Math.max(0, Math.round(Number(min)));
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  if (h < 10) {
    const m = total % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  // Past ten hours the minutes are noise in a list.
  if (h < 48) return `${h} h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `${d} d ${rh} h` : `${d} d`;
}

/** True when every row on the page has no value for this column. */
export function allUnknown(rows, read) {
  return Array.isArray(rows) && rows.length > 0 && rows.every((row) => read(row) == null);
}

// ─── KPI strip ───────────────────────────────────────────────────────────────

export function median(values) {
  const list = values
    .map(Number)
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b);
  if (!list.length) return null;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
}

/** Fewer delivered trips than this and a "typical run" is one truck's story, not the fleet's. */
export const MIN_SAMPLE = 5;

/**
 * The typical loaded run of the latest delivered trips: median km and median time,
 * with how many trips it is the median of. Null fields when there are too few.
 */
export function typicalRun(items) {
  const rows = Array.isArray(items) ? items : [];
  const km = rows.map(loadedKm).filter((v) => v != null);
  const min = rows.map(loadedMin).filter((v) => v != null);
  return {
    km: km.length >= MIN_SAMPLE ? median(km) : null,
    min: min.length >= MIN_SAMPLE ? median(min) : null,
    sample: rows.length,
    measured: km.length,
  };
}

/**
 * Litres the truck burned on the laden leg, the Oil & Average report's rule: the
 * older rows' fuelLadenL, else the laden role's fuel when every segment was measured.
 * A PARTIAL sum misses litres and would overstate the km/L.
 */
export function ladenFuelL(trip) {
  if (trip?.fuelLadenL > 0) return trip.fuelLadenL;
  const laden = trip?.roleEconomics?.laden;
  return laden?.fuelBasis === 'AVAILABLE' && laden.fuelL > 0 ? laden.fuelL : null;
}

/** Shorter loaded runs burn so little that the gauge's noise is most of the reading. */
export const MIN_MILEAGE_KM = 10;

/** The loaded mileage of the latest delivered trips: median km/L, and how many it is the median of. */
export function typicalMileage(items) {
  const rows = Array.isArray(items) ? items : [];
  const kmpl = rows
    .map((trip) => {
      const km = loadedKm(trip);
      const litres = ladenFuelL(trip);
      return km != null && km >= MIN_MILEAGE_KM && litres ? km / litres : null;
    })
    .filter((v) => v != null);
  return {
    kmpl: kmpl.length >= MIN_SAMPLE ? median(kmpl) : null,
    sample: rows.length,
    measured: kmpl.length,
  };
}

/** "20%" of a whole; null when the whole is zero. */
export function shareText(part, whole) {
  if (!whole) return null;
  const pct = (100 * (part || 0)) / whole;
  if (pct > 0 && pct < 1) return '<1%';
  return `${Math.round(pct)}%`;
}

// ─── Needs your answer ───────────────────────────────────────────────────────

/** Why a trip is waiting for an answer, in the order an owner should read them. */
export const NEED_REASONS = [
  {
    key: 'DROP_UNKNOWN',
    label: 'Drop not found',
    why: 'The truck was back at a plant before it stopped anywhere we know as a drop.',
  },
  {
    key: 'DROP_INFERRED',
    label: 'Drop guessed',
    why: 'We took the point where the truck turned round as the drop. Confirm it or move it on the trip.',
  },
  {
    key: 'OTHER',
    label: 'Other checks',
    why: 'A short hop, a GPS gap or a drop that differs from the order.',
  },
];

/** Count a sample of waiting trips by reason. Each trip counts once, under its first reason. */
export function needReasons(items) {
  const counts = { DROP_UNKNOWN: 0, DROP_INFERRED: 0, OTHER: 0 };
  (Array.isArray(items) ? items : []).forEach((trip) => {
    const flags = trip?.flags || [];
    if (flags.includes('DROP_UNKNOWN') || trip?.drop?.source === 'UNKNOWN')
      counts.DROP_UNKNOWN += 1;
    else if (flags.includes('DROP_INFERRED') || trip?.drop?.source === 'INFERRED_TURNAROUND')
      counts.DROP_INFERRED += 1;
    else counts.OTHER += 1;
  });
  return NEED_REASONS.map((reason) => ({ ...reason, count: counts[reason.key] })).filter(
    (reason) => reason.count > 0,
  );
}

/**
 * The place-question queue as one sentence's numbers: how many places wait for a
 * name, how many trips naming all of them settles, and what the busiest few settle.
 */
export function placeQueue(items, top = 10) {
  const list = (Array.isArray(items) ? items : [])
    .map((q) => Number(q?.tripsAffected) || 0)
    .sort((a, b) => b - a);
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  return {
    places: list.length,
    trips: sum(list),
    top: Math.min(top, list.length),
    topTrips: sum(list.slice(0, top)),
  };
}

// ─── Loads on a trip (Trip Operations, handoff §3.1) ─────────────────────────

const NO_LOADS = 'No loads recorded on this trip yet';
const NO_SUMMARY = 'Loads not known for this trip';

/**
 * The four load columns of one row, from the `loads` summary the list sends per
 * trip: `{ count, tonnes, freight: Measured, missingDocs, margin: Measured }`.
 * A missing summary or a missing figure is `—` with the reason — never 0, and an
 * unknown count is never read as "no loads".
 */
export function loadsCells(trip) {
  const s = trip?.loads;
  const count = isKnown(s?.count) ? Number(s.count) : null;
  if (!s || count === 0) {
    const why = s ? NO_LOADS : NO_SUMMARY;
    const none = { text: '—', unknown: true, estimated: false, why, note: null };
    return {
      count,
      tonnes: none,
      freight: none,
      missingDocs: { ...none, tone: 'neutral' },
      margin: none,
    };
  }
  const loadsNote = count == null ? null : `${count} ${count === 1 ? 'load' : 'loads'}`;
  const tonnes = isKnown(s.tonnes)
    ? {
        text: `${formatNum(Number(s.tonnes), { decimals: 1 })} t`,
        unknown: false,
        estimated: false,
        why: null,
        note: loadsNote,
      }
    : {
        text: '—',
        unknown: true,
        estimated: false,
        why: 'Tonnes not recorded on its loads',
        note: loadsNote,
      };
  const money = (m, fallbackWhy) => {
    const view = measured(m);
    return {
      text: view.text,
      unknown: view.unknown,
      estimated: view.estimated,
      why: view.unknown
        ? m
          ? view.why
          : fallbackWhy
        : view.estimated
          ? `${view.basisText}${view.why ? ` · ${view.why}` : ''}`
          : view.why,
      note: view.estimated ? view.basisText : null,
    };
  };
  let missingDocs;
  if (!isKnown(s.missingDocs)) {
    missingDocs = {
      text: '—',
      unknown: true,
      estimated: false,
      why: 'Document checklist not worked out',
      note: null,
      tone: 'neutral',
    };
  } else if (Number(s.missingDocs) === 0) {
    missingDocs = {
      text: 'None',
      unknown: false,
      estimated: false,
      why: null,
      note: null,
      tone: 'ok',
    };
  } else {
    missingDocs = {
      text: `${formatNum(Number(s.missingDocs))} missing`,
      unknown: false,
      estimated: false,
      why: 'Papers the document pack asks for that are not attached',
      note: null,
      tone: 'warn',
    };
  }
  return {
    count,
    tonnes,
    freight: money(s.freight, 'Freight not worked out'),
    missingDocs,
    margin: money(s.margin, 'Margin not worked out'),
  };
}
