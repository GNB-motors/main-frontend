/**
 * The fuel drops /fuel-checks shows, as the trip page shows them — pure.
 *
 * The server stamps each drop onto the trip it happened in (`fuelIncidents` on
 * GET /auto-trips/:id/fuel-summary, `fuelIncidentSummary` on the list). A server
 * that does not send them yet leaves every view here empty, never zero.
 *
 * The words never name a crime: a drop is something a person should check.
 */
import { toISTDateString } from '../../utils/dateUtils';
import { fuelChangeLine } from '../../utils/fuelChange';
import { isMeasured } from '../../utils/measured';
import { toDate } from './autoTripFormat';
import { fmtLitres } from './tripFuel';

export const INCIDENT_KIND_LABEL = {
  THEFT_ALERT: 'Fuel drop alert',
  PARKED_DROP: 'Fuel drop while parked',
  UNEXPLAINED: 'Unexplained fuel drop',
};

/** What reported a drop, as /fuel-checks names it. */
export const INCIDENT_SOURCE_LABEL = {
  THEFT_ALERT: 'FleetEdge alert',
  PARKED_DROP: 'tank sensor while parked',
  UNEXPLAINED: 'fuel balance check',
};

export const INCIDENT_LEG_LABEL = {
  APPROACH: 'Empty to pickup',
  LADEN: 'Loaded',
  RETURN: 'Empty return',
};

const ms = (v) => toDate(v)?.getTime() ?? null;

/** A stable id for keys and timeline rows; the server's key when it sent one. */
export const incidentId = (incident) =>
  `fuel-${incident.key || `${incident.kind}-${ms(incident.startAt)}`}`;

/**
 * A person's answer about a drop (PUT …/fuel-incidents/:key/review). FALSE is a
 * false alarm: the drop stays on the trip, struck through, and leaves its totals.
 * CONFIRMED says the drop was real. No answer is no field at all.
 */
export const REVIEW = { FALSE: 'FALSE', CONFIRMED: 'CONFIRMED', WITHDRAWN: 'WITHDRAWN' };

export const REVIEW_LABEL = {
  FALSE: 'False alarm · not counted',
  CONFIRMED: 'Checked · real drop',
};

const reviewOf = (incident) =>
  incident?.review === REVIEW.FALSE || incident?.review === REVIEW.CONFIRMED
    ? incident.review
    : null;

/** A false alarm: shown struck through, left out of every total. */
export const isWaived = (incident) => reviewOf(incident) === REVIEW.FALSE;

/**
 * The review as the card shows it. `evidenceChanged` is the server's word: true
 * when the litres or the sources moved after the answer (the answer stays), null
 * when it cannot tell — and then no badge, never a guess.
 */
export function reviewView(incident) {
  const review = reviewOf(incident);
  return {
    review,
    waived: review === REVIEW.FALSE,
    label: review ? REVIEW_LABEL[review] : null,
    evidenceChanged: review != null && incident.evidenceChanged === true,
  };
}

/** "2 drops to check · 1 false alarm", or the sentence for a trip with none. */
export function dropsHeadline(incidents) {
  const list = incidents || [];
  if (!list.length) return 'No fuel drop on this trip';
  const waived = list.filter(isWaived).length;
  const open = list.length - waived;
  const parts = [];
  if (open) parts.push(`${open} drop${open === 1 ? '' : 's'} to check`);
  if (waived) parts.push(`${waived} false alarm${waived === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

/**
 * The incidents with a just-saved answer laid over them, until the trip's fuel
 * summary is read again. `saved` maps an incident key to the incident the server
 * sent back.
 */
export function withSavedReviews(incidents, saved) {
  if (!saved || !Object.keys(saved).length) return incidents;
  // Replace, never merge: an undone answer comes back without its review fields.
  return incidents.map((i) => (i.key && saved[i.key] ? saved[i.key] : i));
}

/** The trips-table tooltip, with the false alarms the count leaves out. */
export function fuelDropsCellTitle(summary) {
  const count = Number(summary?.count);
  const waived = Number(summary?.waivedCount);
  const open = Number.isFinite(count) && count > 0;
  const base = open
    ? 'Fuel drops from Fuel checks · open the trip to see each one'
    : 'No fuel drop from Fuel checks on this trip';
  if (!Number.isFinite(waived) || waived <= 0) return base;
  const litres = isMeasured(summary.waivedLitres) ? ` (${fmtLitres(summary.waivedLitres)})` : '';
  const note = `${waived} marked false alarm${waived === 1 ? '' : 's'}${litres}, not counted`;
  return open ? `${base} · ${note}` : `No open fuel drop · ${note}`;
}

/** "2 · 34.0 L" for the trips table; "—" when the trip has none or the server sent nothing. */
export function fuelDropsCellText(summary) {
  const count = Number(summary?.count);
  if (!summary || !Number.isFinite(count) || count <= 0) return '—';
  return isMeasured(summary.litres) ? `${count} · ${fmtLitres(summary.litres)}` : `${count}`;
}

/** The incidents the server sent, oldest first; [] for an old server or none. */
export function incidentsOf(summary) {
  const list = Array.isArray(summary?.fuelIncidents) ? summary.fuelIncidents : [];
  return [...list].filter(Boolean).sort((a, b) => (ms(a.startAt) ?? 0) - (ms(b.startAt) ?? 0));
}

/** One incident as the card and the timeline read it. */
export function incidentView(incident) {
  const sources = (incident.sources?.length ? incident.sources : [incident.kind])
    .map((s) => INCIDENT_SOURCE_LABEL[s])
    .filter(Boolean);
  return {
    id: incidentId(incident),
    title: INCIDENT_KIND_LABEL[incident.kind] || 'Fuel drop',
    change: fuelChangeLine({
      before: incident.before ?? null,
      after: incident.after ?? null,
      change: isMeasured(incident.litres) ? Number(incident.litres) : null,
      drop: true,
    }),
    place: incident.place || null,
    leg: INCIDENT_LEG_LABEL[incident.leg] || null,
    source: sources.length ? `Seen by ${[...new Set(sources)].join(' and ')}` : null,
    at: incident.startAt ?? null,
    ...reviewView(incident),
  };
}

/**
 * `/fuel-checks?vehicle=…&from=…&to=…` over the IST days the trip's drops fall on.
 * The page reads dates only (YYYY-MM-DD), so the window is whole days.
 */
export function fuelChecksHref(registrationNumber, incidents) {
  const params = new URLSearchParams();
  if (registrationNumber) params.set('vehicle', registrationNumber);
  const days = (incidents || [])
    .flatMap((i) => [i.startAt, i.endAt])
    .filter(Boolean)
    .map((v) => toISTDateString(v))
    .filter(Boolean)
    .sort();
  if (days.length) {
    params.set('from', days[0]);
    params.set('to', days[days.length - 1]);
  }
  const query = params.toString();
  return query ? `/fuel-checks?${query}` : '/fuel-checks';
}

/** The replay plays the loaded run unless it shows the whole journey. */
const inScope = (incident, includeAll) =>
  includeAll || incident.leg == null || incident.leg === 'LADEN';

/**
 * The timeline plan with the trip's fuel drops in it: each drop is a
 * `{ type: 'fuel' }` row right before the first step after it, like a toll.
 */
export function withFuelIncidents(plan, incidents, { includeAll = false } = {}) {
  const own = (incidents || [])
    .filter((i) => inScope(i, includeAll) && ms(i.startAt) != null)
    .sort((a, b) => ms(a.startAt) - ms(b.startAt));
  if (!plan || !own.length) return plan;
  const items = [];
  let k = 0;
  const flushBefore = (limit) => {
    while (k < own.length && (limit == null || ms(own[k].startAt) < limit)) {
      items.push({
        type: 'fuel',
        id: incidentId(own[k]),
        incident: own[k],
        playAt: own[k].startAt,
      });
      k += 1;
    }
  };
  plan.items.forEach((it) => {
    if (it.type === 'step' && ms(it.at) != null) flushBefore(ms(it.at));
    items.push(it);
  });
  flushBefore(null);
  return { ...plan, items };
}

/** Markers for the replay map; only drops with a position. `passed` is relative to the replay. */
export function fuelIncidentMarks(incidents, cursorAt, { includeAll = false } = {}) {
  const now = ms(cursorAt);
  return (incidents || [])
    .filter((i) => inScope(i, includeAll) && isMeasured(i.lat) && isMeasured(i.lng))
    .map((i) => {
      const view = incidentView(i);
      return {
        id: incidentId(i),
        at: { lat: Number(i.lat), lng: Number(i.lng) },
        passed: now != null && ms(i.startAt) != null && ms(i.startAt) <= now,
        waived: view.waived,
        title: [view.title, view.change, view.place, view.label].filter(Boolean).join(' · '),
      };
    });
}
