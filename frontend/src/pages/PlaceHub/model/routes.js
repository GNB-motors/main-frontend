import { decodePolyline6 } from '../../../lib/polyline6.js';
import { legEndTitle } from '../intelligence/model/siteSummary.js';

/** One blue, from the least to the most driven route: darker on a light map, lighter on a dark one. */
export const RUN_COLORS = {
  light: ['#256abf', '#1f5ba8', '#184f95', '#123f7c', '#0d366b'],
  dark: ['#5598e7', '#74aaec', '#93bdf1', '#b2d0f6', '#d2e4fb'],
};
/** The band under a line. It keeps the line readable on roads, rivers and satellite pictures. */
export const ROUTE_CASING = { light: '#ffffff', dark: '#0d111e' };
/**
 * How strong a line is drawn at rest. Below 0.75 the least driven route falls
 * under 3:1 against its band, which is where a line stops being easy to see.
 */
const REST_OPACITY = { min: 0.75, max: 0.95 };
const FADED_OPACITY = 0.25;
/** Up to this many lines nothing has to step back for the chosen one. */
export const FADE_ABOVE_LINES = 50;

/** Opacity of one line. Only a chosen route among many makes the others fade. */
export function routeOpacity({ runs, max, active = false, otherSelected = false, lines = 1 }) {
  if (active) return 1;
  if (otherSelected && lines > FADE_ABOVE_LINES) return FADED_OPACITY;
  const share = Math.min(1, Math.max(0, runs) / Math.max(1, max));
  return REST_OPACITY.min + (REST_OPACITY.max - REST_OPACITY.min) * share;
}
export const routeWidth = (runs, max) => 2 + 6 * Math.sqrt(Math.max(0, runs) / Math.max(1, max));
export const routeColor = (runs, dark) =>
  RUN_COLORS[dark ? 'dark' : 'light'][
    runs <= 3 ? 0 : runs <= 6 ? 1 : runs <= 12 ? 2 : runs <= 24 ? 3 : 4
  ];
const endName = (site) => (site ? legEndTitle(site) : 'Unknown place');
export const legTitle = (leg, sites) =>
  `${endName(sites.get(String(leg.fromSiteId)))} → ${endName(sites.get(String(leg.toSiteId)))}`;

export function linkArc(a, b) {
  if (!a || !b || ![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) return [];
  const cos = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  const x = (b.lng - a.lng) * cos;
  const y = b.lat - a.lat;
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const bow = 4 * t * (1 - t) * 0.15;
    return {
      lat: a.lat + t * y - bow * x,
      lng: a.lng + t * (b.lng - a.lng) + (bow * y) / Math.max(0.01, cos),
    };
  });
}

export function decodeRoutes(data) {
  const sites = new Map((data?.sites || []).map((s) => [String(s._id), s]));
  const legs = (data?.legs || []).map((leg) => {
    const segments = (leg.path?.overviewSegments || [])
      .map(decodePolyline6)
      .filter((p) => p.length > 1);
    return {
      ...leg,
      segments: segments.length
        ? segments
        : [linkArc(sites.get(String(leg.fromSiteId)), sites.get(String(leg.toSiteId)))].filter(
            (p) => p.length > 1,
          ),
      title: legTitle(leg, sites),
    };
  });
  return { legs, sites };
}

export function filterRoutes(
  legs,
  { chip = 'all', query = '', siteId = null, sort = 'runs' } = {},
) {
  const q = query.trim().toLocaleLowerCase();
  const values = {
    runs: (l) => l.traversals,
    distance: (l) => l.stats?.km?.p50,
    time: (l) => l.stats?.minutes?.p50,
    fuel: (l) => l.fuelCostP50,
    spread: (l) => (l.stats?.minutes?.p50 > 0 ? l.stats.minutes.p90 / l.stats.minutes.p50 : null),
  };
  const value = values[sort] || values.runs;
  return legs
    .filter((l) => {
      if (Boolean(l.inPlant) !== (chip === 'plant')) return false;
      if (q && !l.title.toLocaleLowerCase().includes(q)) return false;
      if (siteId && String(l.fromSiteId) !== siteId && String(l.toSiteId) !== siteId) return false;
      if (chip === 'busy' && l.traversals < 10) return false;
      if (chip === 'long' && !(l.stats?.km?.p50 >= 150)) return false;
      if (
        chip === 'slow' &&
        !(l.stats?.minutes?.p90 != null && l.latestRunMinutes > l.stats.minutes.p90)
      )
        return false;
      return true;
    })
    .sort(
      (a, b) =>
        (value(b) ?? -Infinity) - (value(a) ?? -Infinity) ||
        b.traversals - a.traversals ||
        String(a._id).localeCompare(String(b._id)),
    );
}

export function drawableRoutes(legs) {
  const pairs = new Map();
  const lines = [];
  for (const leg of legs) {
    const existing = leg.sameRoadAsReverse && leg.pairKey && pairs.get(leg.pairKey);
    if (existing && existing.legs.every((l) => l.sameRoadAsReverse)) {
      existing.legs.push(leg);
      existing.runs += leg.traversals;
    } else {
      const line = {
        id: String(leg._id),
        legs: [leg],
        segments: leg.segments,
        source: leg.path?.source || 'NONE',
        runs: leg.traversals,
      };
      lines.push(line);
      if (leg.sameRoadAsReverse && leg.pairKey) pairs.set(leg.pairKey, line);
    }
  }
  return lines.sort((a, b) => a.runs - b.runs);
}

export function routeFitPoints(legs) {
  return legs.filter((l) => !l.inPlant).flatMap((l) => l.segments.flat());
}
