/**
 * The name shown under a place pill, the way Google labels its own pins.
 * Names only appear from street zoom: further out they would bury the trucks.
 */
export const PILL_LABEL_MIN_ZOOM = 15;
const MAX_CHARS = 28;

/** Whether pill names are shown at this zoom. */
export function showsPillLabels(zoom) {
  return Number(zoom) >= PILL_LABEL_MIN_ZOOM;
}

/** A google.maps.MarkerLabel for a place, or null when it has no real name. */
export function pillLabel(place) {
  const name = String(place?.name || '').trim();
  if (!name || name === 'Unnamed place' || name === 'Unnamed site') return null;
  const text = name.length > MAX_CHARS ? `${name.slice(0, MAX_CHARS - 1)}…` : name;
  return {
    text,
    color: '#1f2937',
    fontSize: '11px',
    fontWeight: '600',
    className: 'lt-place-pill-label',
  };
}
