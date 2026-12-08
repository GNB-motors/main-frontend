/**
 * Whether the open-data place pills (pumps, dhabas, hospitals…) belong on the
 * map. They are part of the base map, like Google's own pins, so they show on
 * the Live view with or without a truck picked, and on the Places tab. They
 * stay off on Routes (the route lines own the map there) and on one truck's
 * own places, which draws that truck's history instead.
 */
export default function mapPillsShown({ isPlacesView, isVehiclePlaces, placesTab }) {
  if (!isPlacesView) return true;
  return !isVehiclePlaces && placesTab === 'places';
}
