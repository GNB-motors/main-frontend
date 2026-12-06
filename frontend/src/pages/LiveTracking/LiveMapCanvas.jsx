import { tollMarkerIcon } from './mapPlaceIcon.js';
import FocusedRouteLayer from './FocusedRouteLayer.jsx';
import TollLayer from './TrackPlacesTollLayer.jsx';
import PassiveTrailLayer from './PassiveTrailLayer.jsx';
import TrackTollLayers from './TrackTollLayers';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MarkerF, PolylineF } from '@react-google-maps/api';
import VectorGoogleMap from './VectorGoogleMap.jsx';
import { formatDuration } from '../../utils/redesign/format';
import RoadTrailLayer from '../../components/map/RoadTrailLayer';
import { createTrailEndpointIcon } from './trailMarkerIcons.js';
import { createHabitualHaltIcon } from './trailMarkerIcons.js';
import AnimatedVehicleMarkers from './AnimatedVehicleMarkers.jsx';
import focusedMapVehicles from './focusedMapVehicles.js';
import TrackPlacesLayer from './TrackPlacesLayer.jsx';
import TrackReviewLayer from './TrackReviewLayer.jsx';
import TrackIdlingLayer from './TrackIdlingLayer.jsx';
import RouteLayer from '../PlaceHub/map/RouteLayer.jsx';
import PlaceHoverTooltip from '../PlaceHub/map/PlaceHoverTooltip.jsx';
import DraftLayer from '../PlaceHub/map/DraftLayer.jsx';
import MapPlacesLayer from './MapPlacesLayer.jsx';
import ReplayTruckMarker from './ReplayTruckMarker.jsx';
import ReplayRouteLayer from './ReplayRouteLayer.jsx';
import TrafficLayer from './TrafficLayer.jsx';
import TrackMapLayers from './TrackMapLayers.jsx';
import replayAppearance from '../../components/map/replayAppearance.js';
import { DEFAULT_LIMIT_KMH } from '../RouteHub/views/replay/replayConstants.js';
import { destinationHeading, routeLines as predictionLines } from './whereNextModel';
import { resolveMapColor } from './mapColor';
import { playheadAt } from './trackLayersModel';
import { isNearEdge, trackFitPadding } from './trackMapCamera';
import useFollowCamera from './useFollowCamera.js';
import { bearingDegrees } from './geoMath.js';
import { OSM_MAP_TYPE_ID } from './osmGoogleMapType.js';
import OsmAttribution from '../../components/map/OsmAttribution.jsx';

const SharedBasemap =
  import.meta.env.VITE_TRACKING_SHARED_BASEMAP === 'true'
    ? lazy(() => import('./basemap/SharedBasemap.jsx'))
    : null;

const INDIA_CENTER = { lat: 22.5937, lng: 78.9629 };

/** The routes layer has no sites until the owner turns it on. */
const NO_SITES = new Map();

export default function LiveMapCanvas({
  isLoaded,
  loadError,
  mapZoom,
  onMapLoad,
  onMapGesture,
  onMapIdle,
  mapRef,
  mapOptions,
  mapVehicles,
  selectedId,
  setSelectedId,
  setIsRailOpen,
  isTrailVisible,
  trailCoords,
  roadTrail,
  selectedStatusColor,
  replayState,
  replayPtsCoords,
  replayRunPaths,
  replayRoadLayers,
  replayBaseLayers,
  replayCurrentPos,
  replaySpeed,
  trailSegments,
  fallbackSingleColor,
  habitualHalts,
  isHabitualHaltsVisible,
  segmentByTrip,
  tollPlazas = [],
  places = [],
  extraPlaces = [],
  basemapLandmarks,
  selectedPlaceId = null,
  onSelectPlace,
  placesDark = false,
  isTrafficOn = false,
  map = null,
  track = null,
  trackPlayheadTime = null,
  trackRoad = null,
  trackTolls = null,
  trackReg = '',
  trackReplay = true,
  reviewItems = [],
  selectedReviewId = null,
  onSelectReviewSite,
  idlingRows = [],
  onSelectIdling,
  focusedRoute = null,
  routeLines = [],
  routeSites = NO_SITES,
  onPickRoute,
  draft = null,
  onDraftChange,
  onDraftMapClick,
  placesPanelOpen = false,
  passiveTrail = null,
  whereNext = null,
  whereNextPosition = null,
  followCameraEnabled = false,
  restoreFollowView = true,
  onFollowUnavailable,
}) {
  /* When the user disables per-trip segmentation we fall back to a single
     polyline (visual continuity with the legacy behavior). The fallback
     color is palette slot 0 — distinct from the selected status color so
     the user can still see the breadcrumb while a heavy trail is up. */
  const showSegments =
    !replayState.on &&
    isTrailVisible &&
    trailCoords.length > 1 &&
    segmentByTrip &&
    trailSegments &&
    trailSegments.length > 0;
  const showSingleTrail =
    !replayState.on &&
    isTrailVisible &&
    trailCoords.length > 1 &&
    (!segmentByTrip || !trailSegments || trailSegments.length === 0);
  // In Track mode only the tracked truck matters, drawn by TrackMapLayers as
  // the moving playhead; the rest of the live fleet is hidden so the owner
  // watches one truck at a time (back out to pick another).
  const fleetOnMap =
    track && trackReplay
      ? []
      : focusedMapVehicles(mapVehicles, {
          selectedId,
          replayOn: replayState.on,
        });

  // In Track mode the truck being watched is drawn by ReplayTruckMarker: an
  // overlay that sits above the line and turns with the heading. Its position
  // is interpolated from the fixes around the playhead time.
  const trackPoints = useMemo(() => (Array.isArray(track?.points) ? track.points : []), [track]);
  const trackPlayhead = useMemo(
    () => (track && trackPlayheadTime ? playheadAt(trackPoints, trackPlayheadTime) : null),
    [track, trackPoints, trackPlayheadTime],
  );

  // Fit the whole trail once when it arrives, so the owner sees the whole
  // drive instead of a three-kilometre slice of it. The fit happens once per
  // trail: a change of range is a new trail and gets its own fit.
  const fittedTrailRef = useRef(null);
  const renderingType = followCameraEnabled ? 'VECTOR' : 'RASTER';
  const [loadedMap, setLoadedMap] = useState(null);
  const mapInstance = loadedMap
    ? loadedMap.renderingType === renderingType
      ? loadedMap.instance
      : null
    : mapRef?.current || map;
  const handleMapLoad = useCallback(
    (instance) => {
      setLoadedMap({ instance, renderingType });
      onMapLoad?.(instance);
    },
    [onMapLoad, renderingType],
  );
  const handleMapUnmount = useCallback(
    (instance) => {
      if (mapRef?.current === instance) mapRef.current = null;
    },
    [mapRef],
  );
  const [readyBasemap, setReadyBasemap] = useState(null);
  const onBasemapReady = useCallback((instance, typeId) => {
    setReadyBasemap((previous) => {
      if (typeId) return { instance, typeId };
      return previous?.instance === instance ? null : previous;
    });
  }, []);
  const showSharedBasemap = Boolean(SharedBasemap && mapInstance && !followCameraEnabled);
  const sharedMapType =
    showSharedBasemap && readyBasemap?.instance === mapInstance ? readyBasemap.typeId : null;
  const selectedVehicle = mapVehicles.find((vehicle) => vehicle.id === selectedId);
  const replayHeading = useMemo(() => {
    const path = replayRunPaths?.at(-1)?.path || [];
    if (!replayCurrentPos) return null;
    const previous = path
      .slice(0, -1)
      .findLast(
        (point) => point.lat !== replayCurrentPos.lat || point.lng !== replayCurrentPos.lng,
      );
    const start = previous || replayPtsCoords?.[0];
    const end = previous
      ? replayCurrentPos
      : replayPtsCoords?.find((point) => point.lat !== start?.lat || point.lng !== start?.lng);
    return start && end ? bearingDegrees([start.lat, start.lng], [end.lat, end.lng]) : null;
  }, [replayRunPaths, replayCurrentPos, replayPtsCoords]);
  const followTarget = track
    ? trackPlayhead && { ...trackPlayhead, heading: trackPlayhead.headingDeg }
    : replayState.on
      ? replayCurrentPos && { ...replayCurrentPos, heading: replayHeading }
      : selectedVehicle?.hasFix
        ? {
            lat: selectedVehicle.lat,
            lng: selectedVehicle.lng,
            heading: selectedVehicle.courseDegrees,
          }
        : null;
  const cameraHeading = useFollowCamera({
    map: mapInstance,
    enabled: followCameraEnabled,
    target: followTarget,
    restoreView: restoreFollowView,
    onUnavailable: onFollowUnavailable,
  });
  useEffect(() => {
    if (followCameraEnabled || !track || !mapInstance || !window.google?.maps?.LatLngBounds) return;
    if (trackPoints.length < 2) return;
    const key = `${trackReg}:${trackPoints.length}:${trackPoints[0]?.t ?? ''}:${
      trackPoints[trackPoints.length - 1]?.t ?? ''
    }`;
    if (fittedTrailRef.current === key) return;
    fittedTrailRef.current = key;
    const bounds = new window.google.maps.LatLngBounds();
    trackPoints.forEach((point) => bounds.extend({ lat: point.lat, lng: point.lng }));
    mapInstance.fitBounds(bounds, trackFitPadding({ placesPanelOpen }));
  }, [track, trackPoints, mapInstance, placesPanelOpen, trackReg, followCameraEnabled]);

  // Keep the truck in view while the drive plays: when it comes close to an
  // edge of the visible box the map is panned to it. The zoom never changes.
  useEffect(() => {
    if (followCameraEnabled || !track || !trackPlayhead || !mapInstance) return;
    const box = mapInstance.getBounds?.();
    const ne = box?.getNorthEast?.();
    const sw = box?.getSouthWest?.();
    if (!ne || !sw) return;
    const toPoint = (value) =>
      typeof value?.lat === 'function' ? { lat: value.lat(), lng: value.lng() } : value;
    const point = { lat: trackPlayhead.lat, lng: trackPlayhead.lng };
    if (!isNearEdge(point, { ne: toPoint(ne), sw: toPoint(sw) })) return;
    mapInstance.panTo(point);
  }, [track, trackPlayhead, mapInstance, followCameraEnabled]);

  // Hover details belong only to the current truck and visible halt layer.
  const [hoveredHalt, setHoveredHalt] = useState(null);
  useEffect(() => {
    setHoveredHalt(null);
  }, [habitualHalts, isHabitualHaltsVisible, selectedId]);

  // Track mode reduces boundary clutter while keeping roads and road names
  // so the owner can locate the journey. Memoised so playback,
  // which re-renders every frame, does not re-apply the whole style each time.
  const effectiveMapOptions = useMemo(
    () =>
      track
        ? {
            ...mapOptions,
            isFractionalZoomEnabled: followCameraEnabled,
            styles: [
              ...(mapOptions?.styles || []),
              { featureType: 'road', stylers: [{ visibility: 'on' }] },
              { featureType: 'transit', stylers: [{ visibility: 'off' }] },
              {
                featureType: 'administrative',
                elementType: 'geometry',
                stylers: [{ visibility: 'off' }],
              },
              {
                featureType: 'water',
                elementType: 'geometry.stroke',
                stylers: [{ visibility: 'off' }],
              },
              {
                featureType: 'landscape',
                elementType: 'geometry.stroke',
                stylers: [{ visibility: 'off' }],
              },
            ],
          }
        : { ...mapOptions, isFractionalZoomEnabled: followCameraEnabled },
    [track, mapOptions, followCameraEnabled],
  );
  const renderedMapOptions = useMemo(() => {
    if (!SharedBasemap || followCameraEnabled) return effectiveMapOptions;
    return {
      ...effectiveMapOptions,
      backgroundColor: 'transparent',
      ...(sharedMapType ? { mapTypeId: sharedMapType, isFractionalZoomEnabled: true } : {}),
    };
  }, [effectiveMapOptions, followCameraEnabled, sharedMapType]);
  return (
    <div
      id="map"
      className="gmap-host"
      onWheelCapture={onMapGesture}
      onPointerDownCapture={onMapGesture}
    >
      {!isLoaded ? (
        <div className="gmap-loading">
          <div className="gmap-spinner" />
          <span>Loading Google Maps…</span>
        </div>
      ) : loadError ? (
        <div className="gmap-error">
          <span>Error loading Google Maps. Please check your connection and API key.</span>
        </div>
      ) : (
        <VectorGoogleMap
          osmBasemap
          mapContainerStyle={{ width: '100%', height: '100%' }}
          renderingType={renderingType}
          center={INDIA_CENTER}
          zoom={12}
          onLoad={handleMapLoad}
          onUnmount={handleMapUnmount}
          onIdle={onMapIdle}
          onClick={(event) => {
            setHoveredHalt(null);
            if (draft && event?.latLng)
              onDraftMapClick?.({ lat: event.latLng.lat(), lng: event.latLng.lng() });
          }}
          options={renderedMapOptions}
        >
          {showSharedBasemap && (
            <Suspense fallback={null}>
              <SharedBasemap
                googleMap={mapInstance}
                landmarks={basemapLandmarks}
                onReady={onBasemapReady}
                satellite={mapOptions.mapTypeId === 'hybrid'}
              />
            </Suspense>
          )}
          {/* Google's live traffic, as a display layer only. The owner acts
              on the congestion in the vehicle panel's ETA, which comes from
              our own road network, not from this layer. */}
          <TrafficLayer map={mapInstance} enabled={isTrafficOn} />
          {!track && !replayState.on && !isTrailVisible ? (
            <PassiveTrailLayer trail={passiveTrail} color={resolveMapColor(selectedStatusColor)} />
          ) : null}
          {predictionLines(whereNext?.data, whereNext?.open, whereNextPosition).map(
            ({ path, index, weak }) => (
              <PolylineF
                key={`where-next-${index}`}
                path={path}
                options={{
                  strokeOpacity: 0,
                  icons: [
                    {
                      icon: {
                        path: 'M 0,-1 0,1',
                        strokeColor: resolveMapColor(selectedStatusColor),
                        strokeOpacity: index || weak ? 0.35 : 0.9,
                        strokeWeight: index ? 2 : 3,
                        scale: 3,
                      },
                      offset: '0',
                      repeat: '16px',
                    },
                  ],
                }}
              />
            ),
          )}
          {whereNext?.data &&
          !whereNext.data.held &&
          Number.isFinite(whereNext.data.destinations?.[0]?.place?.lat) &&
          Number.isFinite(whereNext.data.destinations?.[0]?.place?.lng) ? (
            <MarkerF
              position={{
                lat: whereNext.data.destinations[0].place.lat,
                lng: whereNext.data.destinations[0].place.lng,
              }}
              title={destinationHeading(whereNext.data.destinations[0])}
              label={{
                text: destinationHeading(whereNext.data.destinations[0]),
                className: 'where-next-map-label',
              }}
            />
          ) : null}

          {/* Track mode: one truck's history, drawn over the live map. */}
          {track ? (
            <TrackMapLayers
              track={track}
              zoom={mapZoom}
              playheadTime={trackPlayheadTime}
              roadTrail={trackRoad}
            />
          ) : null}

          {/* Track mode: the truck being replayed, on an overlay so it sits
              above the line and turns with the heading. */}
          {track && trackPlayhead ? (
            <ReplayTruckMarker
              position={{ lat: trackPlayhead.lat, lng: trackPlayhead.lng }}
              heading={trackPlayhead.headingDeg ?? 0}
              cameraHeading={cameraHeading}
              fast={(trackPlayhead.speedKmh ?? 0) > DEFAULT_LIMIT_KMH}
              speedKmh={trackPlayhead.speedKmh ?? 0}
              ignition={trackPlayhead.ignition}
              registration={trackReg || track?.vehicle?.registrationNumber || track?.reg || ''}
            />
          ) : null}

          {trackTolls ? (
            <TrackTollLayers passes={trackTolls.passes} playheadTime={trackPlayheadTime} />
          ) : null}

          {/* Places (Place Hub's confirmed places) — under the fleet, never hiding a truck. */}
          <TrackPlacesLayer
            places={places}
            selectedId={selectedPlaceId}
            onSelect={onSelectPlace}
            zoom={mapZoom}
            dark={placesDark}
          />

          {/* The landmark layers (pumps, dhabas, hospitals…) — under the
              fleet too, so a truck is never hidden by a pin. */}
          <TollLayer plazas={tollPlazas} interactive markerIcon={tollMarkerIcon} />
          <MapPlacesLayer places={extraPlaces} selectedId={selectedPlaceId} zoom={mapZoom} />

          {/* The live control room's own layers: the places nobody has
              answered for, the routes the fleet runs, and the trucks idling
              right now. They are fleet-wide, so Track mode (one truck's
              history) hides them: drawn under a replay they bury it. */}
          {!track && reviewItems.length ? (
            <TrackReviewLayer
              items={reviewItems}
              selectedId={selectedReviewId}
              onSelect={onSelectReviewSite}
            />
          ) : null}

          {!track && idlingRows.length ? (
            <TrackIdlingLayer rows={idlingRows} onSelect={onSelectIdling} />
          ) : null}

          <FocusedRouteLayer route={focusedRoute} />
          {!focusedRoute && !track && routeLines.length ? (
            <RouteLayer
              dimmed={Boolean(selectedId)}
              map={mapInstance}
              lines={routeLines}
              sites={routeSites}
              selectedId={null}
              hoveredId={null}
              onPick={onPickRoute}
              onHover={() => {}}
              onSite={() => {}}
              isDark={placesDark}
              detail={null}
              showEngine={false}
              zoom={mapZoom}
              neutral
            />
          ) : null}

          {/* The place or zone being written right now, drawn where it will sit. */}
          {draft ? <DraftLayer draft={draft} onDraftChange={onDraftChange} /> : null}

          {/* Fleet Vehicle Markers — imperative markers that glide between
              SSE fixes instead of teleporting (see AnimatedVehicleMarkers).
              Only the selected truck while its Trail or Replay is up. */}
          <AnimatedVehicleMarkers
            vehicles={fleetOnMap}
            selectedId={selectedId}
            mapZoom={mapZoom}
            cameraHeading={cameraHeading}
            onSelect={(id) => {
              setSelectedId(id);
              setIsRailOpen(true);
            }}
          />

          {/* Fleet weather — compact chips over UNselected trucks in adverse
              weather (rain/thunder/snow), zoom-gated so a wide view stays clean.
              Rendered before the selected bubble so that bubble sits on top. */}

          {/* Weather — an animated condition bubble floating above the active
              truck: the selected vehicle live, or the moving marker during
              replay (then showing the trip's own hour). Provider credit travels
              with it; the full clickable attribution is in the detail panel. */}

          {/* Breadcrumb Trail — split per trip when the trail endpoint
              gave us trip ids, otherwise fall back to a single polyline.
              Trip segments inherit each trip's deterministic color so the
              legend swatch and the polyline match. */}
          {showSegments &&
            (roadTrail && roadTrail.mode === 'MATCHED' ? (
              <RoadTrailLayer trail={roadTrail} color={selectedStatusColor} />
            ) : (
              trailSegments.map((seg, i) => (
                <PolylineF
                  key={`trip-seg-${seg.tripId ?? 'none'}-${i}`}
                  path={seg.coords}
                  options={{
                    strokeColor: seg.color,
                    strokeOpacity: 0,
                    strokeWeight: 4,
                    icons: replayAppearance.googleRoute(window.google.maps.SymbolPath.CIRCLE).icons,
                  }}
                />
              ))
            ))}

          {showSingleTrail &&
            (roadTrail && roadTrail.mode === 'MATCHED' ? (
              <RoadTrailLayer trail={roadTrail} color={selectedStatusColor} />
            ) : (
              <PolylineF
                path={trailCoords}
                options={{
                  strokeColor: fallbackSingleColor || selectedStatusColor,
                  strokeOpacity: 0,
                  strokeWeight: 4,
                  icons: replayAppearance.googleRoute(window.google.maps.SymbolPath.CIRCLE).icons,
                }}
              />
            ))}

          {!replayState.on && isTrailVisible && trailCoords.length > 1 && (
            <>
              <MarkerF
                position={trailCoords[0]}
                icon={createTrailEndpointIcon('S', selectedStatusColor)}
              />
              <MarkerF
                position={trailCoords[trailCoords.length - 1]}
                icon={createTrailEndpointIcon('E', selectedStatusColor)}
              />
            </>
          )}

          {/* Habitual-halts (places/hub) layer — recurring stops where the
              selected vehicle regularly dwells. Independent of the trail so
              we render it on top, behind nothing. */}
          {isHabitualHaltsVisible &&
            Array.isArray(habitualHalts) &&
            habitualHalts.map((h, i) => {
              if (h.lat == null || h.lng == null) return null;
              const key = `halt-${h.lat.toFixed(5)}-${h.lng.toFixed(5)}-${i}`;
              return (
                <MarkerF
                  key={key}
                  position={{ lat: h.lat, lng: h.lng }}
                  icon={createHabitualHaltIcon(h.occurrences || 1)}
                  zIndex={900}
                  clickable
                  onMouseOver={() => setHoveredHalt({ ...h, key })}
                  onMouseOut={() =>
                    setHoveredHalt((current) => (current?.key === key ? null : current))
                  }
                />
              );
            })}

          {isHabitualHaltsVisible && hoveredHalt ? (
            <PlaceHoverTooltip
              position={{ lat: hoveredHalt.lat, lng: hoveredHalt.lng }}
              label="Habitual stop"
              details={[
                `${hoveredHalt.occurrences || 1}× stopped here`,
                `Usually ~${formatDuration(Math.round((hoveredHalt.medianDwellMs || 0) / 60000))}`,
              ]}
            />
          ) : null}

          {/* Trip Replay */}
          {replayState.on && replayPtsCoords.length > 1 && (
            <>
              <ReplayRouteLayer layers={replayBaseLayers} points={replayPtsCoords} />
              {replayBaseLayers.length
                ? replayRoadLayers.map((layer) => (
                    <PolylineF
                      key={`replay-road-${layer.kind}-${layer.t0}`}
                      path={layer.path}
                      options={replayAppearance.googleRoad(
                        layer,
                        window.google.maps.SymbolPath.CIRCLE,
                      )}
                    />
                  ))
                : replayRunPaths.map(({ key, path }) => (
                    <PolylineF
                      key={`replay-run-${key}`}
                      path={path}
                      options={replayAppearance.googleRoute(window.google.maps.SymbolPath.CIRCLE)}
                    />
                  ))}
              <MarkerF
                position={replayPtsCoords[0]}
                icon={createTrailEndpointIcon('S', selectedStatusColor)}
              />
              <MarkerF
                position={replayPtsCoords[replayPtsCoords.length - 1]}
                icon={createTrailEndpointIcon('E', selectedStatusColor)}
              />
              {replayCurrentPos && (
                <ReplayTruckMarker
                  position={replayCurrentPos}
                  heading={replayHeading}
                  cameraHeading={cameraHeading}
                  fast={replaySpeed > DEFAULT_LIMIT_KMH}
                />
              )}
            </>
          )}
        </VectorGoogleMap>
      )}
      {isLoaded &&
      !loadError &&
      !followCameraEnabled &&
      !sharedMapType &&
      mapOptions?.mapTypeId === OSM_MAP_TYPE_ID ? (
        <OsmAttribution />
      ) : null}
    </div>
  );
}
