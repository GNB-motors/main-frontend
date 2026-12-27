import { L } from '../../routeHubMap';
import { inr } from '../../routeHubFormat';
import { decodePolyline6 } from '../../../../lib/polyline6';

/**
 * What the Overview map draws: the road of each route, coloured by its cost per km
 * against the fleet's own average, and the places where a truck went too fast.
 * The colours are map paint, so they are plain values and not theme colours.
 */
export const COST_BANDS = {
  LOW: { label: 'Below your average', color: '#187A32' },
  USUAL: { label: 'Around it', color: '#2F58EE' },
  HIGH: { label: 'Above it', color: '#C2323A' },
};
export const COST_UNKNOWN = { label: 'Not known', color: '#6B7280' };
export const OVERSPEED_COLOR = '#F0AA48';

export const costBand = (route) => COST_BANDS[route?.costBand] || COST_UNKNOWN;

/** The routes with a road to draw, each with its lines. The API sends no road it does not know. */
export function drawableRoutes(routes) {
  return (routes || [])
    .map((route) => ({
      route,
      lines: (route?.path?.segments || []).map(decodePolyline6).filter((line) => line.length > 1),
    }))
    .filter(({ lines }) => lines.length);
}

/** Every overspeed event with a place. */
export function placedEvents(overspeed) {
  return (overspeed?.vehicles || []).flatMap((vehicle) =>
    (vehicle.events || [])
      .filter((event) => event.startLat != null && event.startLng != null)
      .map((event) => ({ ...event, vehicle })),
  );
}

/** One sentence on what the map shows of the routes, and why when it shows none. */
export function roadsLine({ failed, total, drawn }) {
  if (failed) return 'Your routes could not be loaded. Press refresh to try again.';
  if (!total) return 'No detected routes in the last 30 days.';
  if (!drawn) return 'No road is known for these routes yet. It shows once a truck has driven it.';
  if (drawn === total) return 'Every route is drawn. Click one to see its cost.';
  return `${drawn} of ${total} are drawn: the road of the others is not known yet.`;
}

const routeTitle = (route) => {
  const cost = route.costPerKmInr != null ? ` · ${inr(route.costPerKmInr)} per km` : '';
  return `${route.origin || '—'} → ${route.destination || '—'}${cost}`;
};

/** Text as text: a place name is typed by people, and Leaflet reads a string as HTML. */
function asText(text) {
  const node = document.createElement('span');
  node.textContent = text;
  return node;
}

export function drawNetwork(group, map, { drawable, events, onPick, onEvent }) {
  const bounds = L.latLngBounds([]);
  drawable.forEach(({ route, lines }) => {
    const { color } = costBand(route);
    const halo = { color, weight: 12, opacity: 0.12, lineCap: 'round' };
    L.polyline(lines, { ...halo, interactive: false }).addTo(group);
    const road = L.polyline(lines, { color, weight: 4, opacity: 0.9, lineCap: 'round' })
      .bindTooltip(asText(routeTitle(route)), { sticky: true, className: 'tag' })
      .addTo(group);
    road.on('click', () => onPick(route));
    road.on('mouseover', () => road.setStyle({ weight: 6 }));
    road.on('mouseout', () => road.setStyle({ weight: 4 }));
    bounds.extend(road.getBounds());
  });

  events.forEach((event) => {
    const at = [event.startLat, event.startLng];
    L.circleMarker(at, {
      radius: 6,
      color: '#fff',
      weight: 2,
      fillColor: OVERSPEED_COLOR,
      fillOpacity: 1,
    })
      .bindTooltip(asText(`${event.vehicle.registrationNumber} · ${event.maxSpeedKmh} km/h`), {
        className: 'tag',
        direction: 'top',
      })
      .on('click', () => onEvent(event.vehicle))
      .addTo(group);
    bounds.extend(at);
  });

  // The map frames what is plotted. With nothing plotted it sits over India.
  if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 9 });
  else map.setView([22.5, 82], 5);
}
