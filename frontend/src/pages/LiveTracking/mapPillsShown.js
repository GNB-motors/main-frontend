import { PILL_LABEL_MIN_ZOOM } from './placePillLabel.js';

/**
 * Whether the open-data place pills (pumps, dhabas, hospitals…) belong on the
 * map. On the Live view they behave like Google's own pins: they appear only
 * at street zoom, where they no longer cluster. Further out their numbered
 * cluster bubbles buried the trucks, and the Live view has no switch to turn
 * them off. The Places tab shows them at any zoom. They stay off on Routes
 * (the route lines own the map there) and on one truck's own places, which
 * draws that truck's history instead.
 */
export default function mapPillsShown({ isPlacesView, isVehiclePlaces, placesTab, zoom = 0 }) {
  if (!isPlacesView) return Number(zoom) >= PILL_LABEL_MIN_ZOOM;
  return !isVehiclePlaces && placesTab === 'places';
}
