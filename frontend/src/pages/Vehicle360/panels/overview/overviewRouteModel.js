import { haversineKm } from '../../../LiveTracking/geoMath';
import { isInsideIndia } from '../../../PlaceHub/intelligence/model/mapBounds';

// Stops this close together are one place on a map of a whole month.
const CLUSTER_KM = 2;

const isPoint = (point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng);
const at = ({ lat, lng }) => ({ lat, lng });

/** The recorded lines, `[{ id, path }]`. A silent stretch breaks the line: nobody knows that road. */
function routesOf(track) {
  const gaps = (track?.segments || [])
    .filter((segment) => segment.kind === 'GAP')
    .map((gap) => [Date.parse(gap.fromT), Date.parse(gap.toT)]);
  const routes = [];
  let previous = null;
  for (const point of (track?.points || []).filter(isPoint)) {
    const now = Date.parse(point.t);
    const silent = previous && gaps.some(([from, to]) => from < now && to > Date.parse(previous.t));
    if (!previous || silent) routes.push({ id: String(point.t), path: [] });
    routes[routes.length - 1].path.push(at(point));
    previous = point;
  }
  return routes.filter(({ path }) => path.length > 1);
}

/** The long stops, those within 2 km as one place with their number. */
function stopPlacesOf(track) {
  const places = [];
  for (const { place } of track?.stops || []) {
    if (!isPoint(place)) continue;
    const near = places.find(
      (p) => haversineKm([p.lat, p.lng], [place.lat, place.lng]) <= CLUSTER_KM,
    );
    if (near) {
      near.count += 1;
      near.name = near.name || place.name || null;
    } else {
      places.push({
        id: `${place.lat.toFixed(5)},${place.lng.toFixed(5)}`,
        ...at(place),
        count: 1,
        name: place.name || null,
      });
    }
  }
  return places;
}

/**
 * What the overview map draws for one truck: its last position, the roads it
 * recorded and the places it stopped at.
 * `fit` are the points the map must show; a stray fix far outside the country
 * stays drawn but does not zoom the map out to the ocean.
 */
export function overviewRoute(track, livePosition) {
  const position =
    livePosition?.latitude != null && livePosition?.longitude != null
      ? { lat: Number(livePosition.latitude), lng: Number(livePosition.longitude) }
      : null;
  const routes = routesOf(track);
  const stops = stopPlacesOf(track);
  const all = [
    ...(isPoint(position) ? [position] : []),
    ...stops.map(at),
    ...routes.flatMap(({ path }) => path),
  ];
  const inside = all.filter(isInsideIndia);
  return {
    position: isPoint(position) ? position : null,
    routes,
    stops,
    fit: inside.length ? inside : all,
  };
}
