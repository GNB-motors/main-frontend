import { ROLE_LABEL } from '../facilityText.js';
import { legEndTitle } from './siteSummary.js';

/**
 * A group of stop points that may be one place (a plant's gate, weighbridge and
 * loading bay), in words an owner can answer. Pure, no React.
 */

const WHY = {
  SPATIAL: 'Close together. No truck was seen moving between them.',
  COVISIT: 'Trucks move between these points during one visit.',
  SHARED_POI: 'The map shows one plant or site around them.',
  MANAGER_MEMBER: 'They lie inside a place you confirmed.',
};

const ROLE = { ...ROLE_LABEL, FUEL: 'Fuel', YARD: 'Yard', SERVICE: 'Service' };

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

/** The members that can be put on a map, most visited first (the server's order). */
export function regionPoints(region) {
  return (region?.members || []).filter((m) => isNum(m.lat) && isNum(m.lng));
}

/** One member's own name, or what is near it. */
export function memberTitle(member) {
  return legEndTitle(member);
}

/**
 * The group's name: its own, else that of the busiest member that says anything.
 * A bare count stands in only when no member has a name or a label.
 */
export function regionTitle(region) {
  if (region?.name) return region.name;
  const known = (region?.members || []).find((m) => m.name || m.locality?.label);
  if (known) return memberTitle(known);
  const count = region?.memberCount || region?.members?.length || 0;
  return count ? `${count} stop points without a name` : 'Stop points without a name';
}

/** "5 stop points within 889 m" */
export function regionSpread(region) {
  const count = region?.memberCount ?? region?.members?.length ?? null;
  if (count == null) return '—';
  const points = `${count} stop ${count === 1 ? 'point' : 'points'}`;
  if (!isNum(region.diameterM)) return points;
  const m = Math.round(region.diameterM);
  return `${points} within ${m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`}`;
}

/** "31 visits", or null while the server does not send them. */
export function visitsLabel(visits) {
  if (!isNum(visits)) return null;
  return `${visits.toLocaleString('en-IN')} ${visits === 1 ? 'visit' : 'visits'}`;
}

/** Why the points were grouped, as a sentence. Never the raw score behind it. */
export function regionWhy(region) {
  const why = WHY[region?.evidence || region?.autoEvidence?.evidenceClass];
  if (!why) return 'Close together or visited together.';
  const name = region.poi?.match?.name;
  return region.evidence === 'SHARED_POI' && name ? `The map shows ${name} around them.` : why;
}

/** "Pickup, drop" — what trucks do there. Null when nothing is known. */
export function regionRoles(region) {
  const roles = (region?.roleSet || []).map((r) => ROLE[r]).filter(Boolean);
  if (!roles.length) return null;
  const text = roles.join(', ').toLowerCase();
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** Only a person's answer can be taken back; the system re-checks its own every night. */
export function canUndoRegion(region) {
  return ['CONFIRMED', 'REJECTED'].includes(region?.status) && region.decidedBy !== 'SYSTEM';
}

/**
 * The members as circles in a small drawing, to scale: {cx, cy, r} per member.
 * Empty when there is nothing to draw.
 */
export function sketchCircles(region, width, height, pad = 3) {
  const points = regionPoints(region);
  if (!points.length) return [];
  const lat0 = points[0].lat;
  const mPerLat = 111320;
  const mPerLng = mPerLat * Math.cos((lat0 * Math.PI) / 180);
  const flat = points.map((p) => ({
    id: String(p._id),
    x: (p.lng - points[0].lng) * mPerLng,
    y: (lat0 - p.lat) * mPerLat,
    r: Math.max(20, p.radiusM || 0),
  }));
  const minX = Math.min(...flat.map((p) => p.x - p.r));
  const maxX = Math.max(...flat.map((p) => p.x + p.r));
  const minY = Math.min(...flat.map((p) => p.y - p.r));
  const maxY = Math.max(...flat.map((p) => p.y + p.r));
  const scale = Math.min((width - 2 * pad) / (maxX - minX), (height - 2 * pad) / (maxY - minY));
  const left = (width - (maxX - minX) * scale) / 2;
  const top = (height - (maxY - minY) * scale) / 2;
  return flat.map((p) => ({
    id: p.id,
    cx: left + (p.x - minX) * scale,
    cy: top + (p.y - minY) * scale,
    r: Math.max(2, p.r * scale),
  }));
}
