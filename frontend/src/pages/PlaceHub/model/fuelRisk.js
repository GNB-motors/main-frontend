import { provenanceOf } from '../../../services/HotspotService.js';
import { isNum, toNum } from './placeGeometry.js';

export function fromHotspot(h) {
  const provenance = provenanceOf(h);
  const reportedName = h.placeName || h.name || '';
  const coordinateOnly = /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(
    String(reportedName).trim(),
  );
  return {
    id: `hotspot:${h._id}`,
    sourceId: String(h._id),
    // A learned hotspot's place name ("Kharagpur Bypass, Baligerya") rather
    // than the coordinates its stored name was built from.
    name: coordinateOnly ? 'Fuel risk hotspot' : reportedName || 'Fuel risk hotspot',
    lat: toNum(h.centerLat),
    lng: toNum(h.centerLng),
    radiusM: Number(h.radiusM) || 500,
    provenance,
    category: h.category || 'THEFT',
    active: h.active !== false,
    incidentCount: Number(h.incidentCount) || 0,
    lastIncidentAt: h.lastIncidentAt || null,
    readOnly: provenance === 'network',
    raw: h,
  };
}

export const PROVENANCE_LABEL = {
  'own-manual': 'Marked by your team',
  'own-learned': 'Learned from your fleet',
  network: 'Seen across the network',
};

export function drainCellsOf(map) {
  return (map?.buckets || [])
    .filter((b) => isNum(toNum(b.centerLat)) && isNum(toNum(b.centerLng)))
    .map((b) => ({
      id: `drain:${b.cell}`,
      records: b.events || [],
      lat: Number(b.centerLat),
      lng: Number(b.centerLng),
      events: Number(b.count) || 0,
      litres: Number(b.totalLitres) || 0,
      rupees: b.estimatedInr == null ? null : Number(b.estimatedInr),
      vehicles: b.vehicles || [],
    }));
}

export function fuelTotals(hotspots = [], cells = []) {
  return {
    active: hotspots.filter((h) => h.active && h.provenance !== 'network').length,
    network: hotspots.filter((h) => h.active && h.provenance === 'network').length,
    drainRupees: cells.some((c) => c.rupees == null)
      ? null
      : cells.reduce((s, c) => s + c.rupees, 0),
    drainEvents: cells.reduce((s, c) => s + c.events, 0),
  };
}
