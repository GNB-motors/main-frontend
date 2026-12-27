import { useEffect, useMemo, useState } from 'react';
import { MarkerF, PolylineF, useLoadScript } from '@react-google-maps/api';
import VectorGoogleMap from '../../../LiveTracking/VectorGoogleMap';
import { OSM_MAP_TYPE_ID } from '../../../LiveTracking/osmGoogleMapType';
import { compactVehicleIcon } from '../../../LiveTracking/compactVehicleIcon';
import PlaceHoverTooltip from '../../../PlaceHub/map/PlaceHoverTooltip';
import { boundsOf } from '../../../PlaceHub/intelligence/model/mapBounds';
import OsmAttribution from '../../../../components/map/OsmAttribution';
import { googleMapsLoaderOptions } from '../../../../utils/googleMapsLoader';
import { overviewRoute } from './overviewRouteModel';

const MAP_STYLE = { position: 'absolute', inset: 0 };
const ONE_PLACE_ZOOM = 13;
const TRUCK_ZOOM = 10;
const MAP_OPTIONS = {
  disableDefaultUI: true,
  zoomControl: true,
  mapTypeId: OSM_MAP_TYPE_ID,
  clickableIcons: false,
  gestureHandling: 'cooperative',
  maxZoom: 17,
};
const ROUTE_STYLE = {
  strokeColor: '#4469f0',
  strokeOpacity: 0.85,
  strokeWeight: 3,
  clickable: false,
};

const stopIcon = (count) => ({
  path: window.google.maps.SymbolPath.CIRCLE,
  scale: Math.min(20, 8 + Math.sqrt(count) * 2),
  fillColor: '#ffffff',
  fillOpacity: 0.95,
  strokeColor: '#5d5d5e',
  strokeWeight: 1.5,
});

const stopText = (stop) => `${stop.count} long ${stop.count === 1 ? 'stop' : 'stops'}`;

/**
 * Where the truck went in the last 30 days, on the same road map as Live
 * Tracking: the recorded road, the long stops and the last position. Stops come
 * from their own records, so they show also for a box that keeps no road line.
 */
export default function OverviewRouteMap({ track, livePosition, status }) {
  const { isLoaded, loadError } = useLoadScript(googleMapsLoaderOptions);
  const [map, setMap] = useState(null);
  const [hovered, setHovered] = useState(null);
  const { position, routes, stops, fit } = useMemo(
    () => overviewRoute(track, livePosition),
    [track, livePosition],
  );

  useEffect(() => {
    if (!map || !fit.length) return;
    const { north, south, east, west } = boundsOf(fit);
    if (north === south && east === west) {
      map.setCenter({ lat: north, lng: east });
      map.setZoom(ONE_PLACE_ZOOM);
    } else {
      map.fitBounds({ north, south, east, west }, 32);
    }
  }, [map, fit]);

  let notice = null;
  if (!googleMapsLoaderOptions.googleMapsApiKey) notice = 'The map is not available.';
  else if (loadError) notice = 'The map could not load. Refresh the page to try again.';
  else if (!fit.length) notice = 'No position was recorded in the last 30 days.';
  else if (!isLoaded) notice = 'Loading map…';
  if (notice) {
    return (
      <p className="vdo-map-notice" role="status">
        {notice}
      </p>
    );
  }

  return (
    <>
      <VectorGoogleMap
        mapContainerStyle={MAP_STYLE}
        options={MAP_OPTIONS}
        osmBasemap
        center={fit[0]}
        zoom={ONE_PLACE_ZOOM}
        onLoad={setMap}
        onUnmount={() => setMap(null)}
      >
        {routes.map(({ id, path }) => (
          <PolylineF key={id} path={path} options={ROUTE_STYLE} />
        ))}
        {stops.map((stop) => (
          <MarkerF
            key={stop.id}
            position={{ lat: stop.lat, lng: stop.lng }}
            title={`${stop.name || 'Long stop'} · ${stopText(stop)}`}
            icon={stopIcon(stop.count)}
            label={{ text: String(stop.count), fontSize: '11px', fontWeight: '600' }}
            onClick={() => setHovered(stop)}
            onMouseOver={() => setHovered(stop)}
            onMouseOut={() => setHovered(null)}
          />
        ))}
        {position ? (
          <MarkerF
            position={position}
            title="Last position"
            zIndex={1000}
            icon={compactVehicleIcon(
              { status, courseDegrees: livePosition.courseDegrees },
              false,
              false,
              TRUCK_ZOOM,
            )}
          />
        ) : null}
        {hovered ? (
          <PlaceHoverTooltip
            position={{ lat: hovered.lat, lng: hovered.lng }}
            label={stopText(hovered)}
            details={[hovered.name || 'Unnamed place']}
          />
        ) : null}
      </VectorGoogleMap>
      <OsmAttribution />
    </>
  );
}
