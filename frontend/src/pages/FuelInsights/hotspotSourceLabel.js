/**
 * Short "Source" label for a hotspot, from provenanceOf() in HotspotService:
 * 'network' (no org), 'own-manual' (marked by the team) or 'own-learned'.
 * Hotspots are never sourced from a telematics provider, so no provider name here.
 */
export default function hotspotSourceLabel(provenance) {
  if (provenance === 'network') return 'Several fleets';
  if (provenance === 'own-manual') return 'Your team';
  if (provenance === 'own-learned') return 'Your fleet';
  return '—';
}
