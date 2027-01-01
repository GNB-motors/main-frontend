import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleF, MarkerF, useLoadScript } from '@react-google-maps/api';
import VectorGoogleMap from '../../LiveTracking/VectorGoogleMap.jsx';
import { OSM_MAP_TYPE_ID } from '../../LiveTracking/osmGoogleMapType.js';
import OsmAttribution from '../../../components/map/OsmAttribution.jsx';
import PlaceHoverTooltip from './PlaceHoverTooltip.jsx';
import { googleMapsLoaderOptions } from '../../../utils/googleMapsLoader.js';
import { BASE_MAP_OPTIONS } from '../../../utils/baseMapOptions.js';
import { boundsOf } from '../intelligence/model/mapBounds.js';
import './PlacePreviewMap.css';

const NO_CIRCLES = [];
/** The own size of a place: the brand blue, quiet enough to read the map below it. */
const AREA_OPTIONS = {
  fillColor: '#4469f0',
  fillOpacity: 0.14,
  strokeColor: '#4469f0',
  strokeOpacity: 0.8,
  strokeWeight: 1.5,
  clickable: false,
};
/** Distance of a name from its dot, in pixels. Google multiplies a label's origin by the scale. */
const LABEL_GAP_PX = 20;
const labelStyle = (point) =>
  point.numbered
    ? { text: point.label, color: '#ffffff', fontSize: '11px', fontWeight: '600' }
    : {
        text: point.label,
        className: 'ph-preview-map__label',
        fontSize: '12px',
        fontWeight: '500',
      };
const MAP_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

/**
 * The same road/satellite renderer as Live Tracking, sized for Place Hub previews.
 * `circle` marks one risk area in red; `circles` are the sizes of the places shown.
 * A `numbered` point carries its number inside the dot.
 */
export default function PlacePreviewMap({
  points,
  circle = null,
  circles = NO_CIRCLES,
  onSelectPoint = null,
  className = '',
  label,
  osm = false,
}) {
  const { isLoaded, loadError } = useLoadScript(googleMapsLoaderOptions);
  const host = useRef(null);
  const [map, setMap] = useState(null);
  const [satellite, setSatellite] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const center = useMemo(() => ({ lat: points[0].lat, lng: points[0].lng }), [points]);
  const options = useMemo(
    () => ({
      ...BASE_MAP_OPTIONS,
      isFractionalZoomEnabled: false,
      mapTypeId: satellite ? 'hybrid' : osm ? OSM_MAP_TYPE_ID : 'roadmap',
      clickableIcons: false,
      gestureHandling: 'cooperative',
      maxZoom: 17,
    }),
    [satellite, osm],
  );
  const hoveredPoint = useMemo(
    () => points.find((p, idx) => (p.id || String(idx)) === hoveredId) || null,
    [points, hoveredId],
  );

  useEffect(() => {
    if (!map) return;
    if (osm && !satellite) {
      map.setMapTypeId?.(OSM_MAP_TYPE_ID);
    } else {
      map.setMapTypeId?.(satellite ? 'hybrid' : 'roadmap');
    }
  }, [map, osm, satellite]);

  useEffect(() => {
    if (!map) return undefined;
    const fit = () => {
      if (
        points.length === 1 ||
        points.every((point) => point.lat === center.lat && point.lng === center.lng)
      ) {
        map.setCenter(center);
        map.setZoom(15);
      } else {
        map.fitBounds(boundsOf(points), 40);
      }
    };
    fit();
    // Modal opening animations change the canvas dimensions after map construction.
    const timer = setTimeout(fit, 150);
    const resize = new ResizeObserver(() => window.google.maps.event.trigger(map, 'resize'));
    resize.observe(host.current);
    return () => {
      clearTimeout(timer);
      resize.disconnect();
    };
  }, [map, points, center]);

  return (
    <div ref={host} className={`ph-preview-map ${className}`} role="region" aria-label={label}>
      {loadError ? (
        <p className="ph-preview-map__status" role="alert">
          The map could not load. Check your connection and refresh.
        </p>
      ) : !isLoaded ? (
        <p className="ph-preview-map__status" role="status">
          Loading map…
        </p>
      ) : (
        <>
          <VectorGoogleMap
            mapContainerStyle={MAP_STYLE}
            options={options}
            osmBasemap={osm && !satellite}
            center={center}
            zoom={15}
            onLoad={setMap}
            onUnmount={() => setMap(null)}
          >
            {circle && Number.isFinite(circle.lat) && Number.isFinite(circle.lng) ? (
              <CircleF
                center={{ lat: circle.lat, lng: circle.lng }}
                radius={circle.radiusM || 500}
                options={{
                  fillColor: '#dc2626',
                  fillOpacity: 0.12,
                  strokeColor: '#dc2626',
                  strokeOpacity: 0.65,
                  strokeWeight: 1.5,
                  clickable: false,
                }}
              />
            ) : null}
            {circles.map((area) => (
              <CircleF
                key={area.id}
                center={{ lat: area.lat, lng: area.lng }}
                radius={area.radiusM}
                options={AREA_OPTIONS}
              />
            ))}
            {points.map((point, index) => {
              const pid = point.id || String(index);
              const scale = point.numbered ? 10 : point.isVehicle ? 9 : 8;
              const labelY = point.numbered ? 0 : (index ? LABEL_GAP_PX : -LABEL_GAP_PX) / scale;
              return (
                <MarkerF
                  key={pid}
                  position={{ lat: point.lat, lng: point.lng }}
                  title={point.hoverLabel || point.label || 'Place'}
                  onClick={onSelectPoint ? () => onSelectPoint(point) : undefined}
                  onMouseOver={() => setHoveredId(pid)}
                  onMouseOut={() => setHoveredId((cur) => (cur === pid ? null : cur))}
                  icon={{
                    path: window.google.maps.SymbolPath.CIRCLE,
                    scale,
                    fillColor:
                      point.color || (point.isVehicle ? '#dc2626' : index ? '#c56200' : '#4469f0'),
                    fillOpacity: 0.9,
                    strokeColor: '#ffffff',
                    strokeWeight: 2,
                    labelOrigin: new window.google.maps.Point(0, labelY),
                  }}
                  label={point.label ? labelStyle(point) : undefined}
                />
              );
            })}
            {hoveredPoint ? (
              <PlaceHoverTooltip
                position={{ lat: hoveredPoint.lat, lng: hoveredPoint.lng }}
                label={hoveredPoint.hoverLabel || hoveredPoint.label || 'Location'}
                details={hoveredPoint.details}
              />
            ) : null}
          </VectorGoogleMap>
          {osm && !satellite ? <OsmAttribution /> : null}
          <div className="ph-preview-map__modes" role="group" aria-label="Map style">
            <button type="button" aria-pressed={!satellite} onClick={() => setSatellite(false)}>
              Map
            </button>
            <button type="button" aria-pressed={satellite} onClick={() => setSatellite(true)}>
              Satellite
            </button>
          </div>
        </>
      )}
    </div>
  );
}
