import { useMemo } from 'react';
import PlacePreviewMap from '../map/PlacePreviewMap.jsx';
import { memberTitle, regionPoints, regionTitle, visitsLabel } from './model/regionRows.js';

/** The members of one group on the map: numbered as in the list, each with its own circle. */
export default function RegionMap({ region }) {
  const members = useMemo(() => regionPoints(region), [region]);
  const points = useMemo(
    () =>
      members.map((m, i) => ({
        id: String(m._id),
        lat: m.lat,
        lng: m.lng,
        label: String(i + 1),
        numbered: true,
        hoverLabel: memberTitle(m),
        details: [visitsLabel(m.visits)].filter(Boolean),
        color: '#4469f0',
      })),
    [members],
  );
  const circles = useMemo(
    () =>
      members
        .filter((m) => m.radiusM > 0)
        .map((m) => ({ id: String(m._id), lat: m.lat, lng: m.lng, radiusM: m.radiusM })),
    [members],
  );
  if (!points.length)
    return (
      <div className="pi-mini-map pi-mini-map--empty">
        The positions of these points could not be loaded.
      </div>
    );
  return (
    <PlacePreviewMap
      points={points}
      circles={circles}
      osm
      className="pi-mini-map"
      label={`Map of ${regionTitle(region)}`}
    />
  );
}
