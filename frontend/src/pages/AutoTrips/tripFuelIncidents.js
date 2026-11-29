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
        title: [view.title, view.change, view.place].filter(Boolean).join(' · '),
      };
    });
}
