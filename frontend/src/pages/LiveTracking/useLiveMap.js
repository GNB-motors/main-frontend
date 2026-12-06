import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LiveTrackingService } from './LiveTrackingService.jsx';
import RoadService from '../../services/RoadService';
import { decodePolyline6 } from '../../lib/polyline6';
import { LIGHT_MAP_STYLE, DARK_MAP_STYLE } from './mapStyles.js';
import useTrailGeometry from './useTrailGeometry.js';
import useTrackReplay from './useTrackReplay.js';
import useTrailHistory from './useTrailHistory.js';
import { OSM_MAP_TYPE_ID } from './osmGoogleMapType.js';
import { animateCamera } from './mapCameraAnimate.js';

/* Map viewport, trail layers and replay share the same map instance. */
export default function useLiveMap({
  theme,
  mapMode,
  vehicles,
  fleetScope = '',
  selectedId,
  selectedVehicle,
  suspendFollow = false,
  showToast,
  onMapClick,
}) {
  // Trail & Replay state
  const [trailLoading, setTrailLoading] = useState(false);
  const [isTrailVisible, setIsTrailVisible] = useState(false);
  const [trailPoints, setTrailPoints] = useState([]);
  // Raw trail payload, kept so useTrailGeometry can split per trip / recognise breaks.
  const [rawTrailPoints, setRawTrailPoints] = useState([]);
  // Trip metadata from the trail endpoint (tripId -> { number, origin, destination, distance }).
  const [trips, setTrips] = useState([]);
  // Plan stops (origin / destination) lifted from the trail response.
  const [planStops, setPlanStops] = useState([]);
  const [roadTrail, setRoadTrail] = useState(null); // road geometry from our engine (plan P4.10)

  // Habitual halts are independent of the current trail.
  const [habitualHalts, setHabitualHalts] = useState([]);
  const [habitualHaltsLoading, setHabitualHaltsLoading] = useState(false);
  const [isHabitualHaltsVisible, setIsHabitualHaltsVisible] = useState(false);
  const [habitualHaltsLoadedFor, setHabitualHaltsLoadedFor] = useState(null);
  // Per-trip colours are enabled by default.
  const [segmentByTrip, setSegmentByTrip] = useState(true);

  // The visible map box, updated only when the map goes idle. Panning does
  // not fire a request per frame — the places endpoint is asked once the
  // map settles (F1.4).
  const [mapBounds, setMapBounds] = useState(null);

  // Use this org's road edges; pooled congestion needs three contributing orgs.
  const [congestion, setCongestion] = useState(null);
  const [congestionLoading, setCongestionLoading] = useState(false);
  const [isCongestionVisible, setIsCongestionVisible] = useState(false);
  const [congestionNotice, setCongestionNotice] = useState('');

  const toggleCongestion = useCallback(
    async (v = true) => {
      if (isCongestionVisible && v !== true) {
        setIsCongestionVisible(false);
        return;
      }
      if (congestion) {
        setIsCongestionVisible(true);
        return;
      }
      setCongestionLoading(true);
      try {
        const data = await RoadService.getOrgCongestionIfEnabled({ live: true, limit: 400 });
        if (!data) {
          setCongestionNotice(
            'The road engine is off, so there is no road-matched traffic to draw.',
          );
          setCongestion({ rows: [], coverage: null });
          setIsCongestionVisible(true);
          return;
        }
        setCongestion({ rows: data.rows || [], coverage: data.coverage || null });
        setIsCongestionVisible(true);
        const live = data.coverage?.live;
        if (live) {
          setCongestionNotice(
            `Live crossings in the last ${live.windowMin} min: ${live.crossings} on ${live.edgesLive} shown edge(s).`,
          );
        }
        fitToCongestion(data.rows || []);
      } finally {
        setCongestionLoading(false);
      }
    },
    [congestion, isCongestionVisible],
  );

  // Frame congestion when its geometry first arrives.
  function fitToCongestion(rows) {
    if (!mapRef.current || !window.google) return;
    const withGeom = rows.filter((r) => r.geom).slice(0, 400);
    if (!withGeom.length) return;
    const bounds = new window.google.maps.LatLngBounds();
    withGeom.forEach((r) => decodePolyline6(r.geom).forEach((p) => bounds.extend(p)));
    mapRef.current.fitBounds(bounds, { top: 70, right: 70, bottom: 70, left: 70 });
  }

  const [mapZoom, setMapZoom] = useState(12);

  // Map & interaction refs
  const mapRef = useRef(null);
  const hasLoadedMapRef = useRef(false);
  const didAutoFitRef = useRef(false);
  const overviewScopeRef = useRef(fleetScope);
  const overviewSelectionRef = useRef(selectedId);
  // Zoom once per selection, so live updates preserve the user's zoom.
  const zoomedSelectionRef = useRef(null);
  // The click handler is kept in a ref so a new callback does not make the
  // map re-register its listener on every render.
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const mapClickListenerRef = useRef(null);
  const mapZoomListenerRef = useRef(null);
  const zoomButtonTarget = useRef(null);
  const trailHistory = useTrailHistory({
    selectedId,
    mapRef,
    showToast,
    setTrailLoading,
    setTrailPoints,
    setRawTrailPoints,
    setTrips,
    setPlanStops,
    setRoadTrail,
    setIsTrailVisible,
  });
  const { replayState, setReplayState, enterReplay, exitReplay } = useTrackReplay({
    trailSelection: trailHistory.selection,
    beforeLoad: trailHistory.cancel,
    selectedId,
    mapRef,
    showToast,
    setTrailLoading,
    setTrailPoints,
    setRawTrailPoints,
    setTrips,
    setPlanStops,
    setRoadTrail,
    setIsTrailVisible,
  });

  /* ---------------- Google Map Configuration & State ---------------- */
  const mapOptions = useMemo(
    () => ({
      disableDefaultUI: true,
      isFractionalZoomEnabled: false,
      zoomControl: false,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      styles: theme === 'dark' ? DARK_MAP_STYLE : LIGHT_MAP_STYLE,
      mapTypeId: mapMode === 'sat' ? 'hybrid' : OSM_MAP_TYPE_ID,
      gestureHandling: 'greedy',
      // Google's own POIs are clickable: a click opens them in Google Maps
      // instead of Google's info window (handled by the map click listener).
      clickableIcons: false,
    }),
    [theme, mapMode],
  );

  // VectorGoogleMap applies map type changes with the other mutable options.

  // Fit the visible fleet, including last-known positions in the Offline filter.
  const fitToFleetVehicles = useCallback(
    (map) => {
      if (!map || !window.google) return false;
      const located = vehicles.filter(
        (v) => v.hasFix && Number.isFinite(v.lat) && Number.isFinite(v.lng),
      );
      if (!located.length) return false;
      const bounds = new window.google.maps.LatLngBounds();
      located.forEach((v) => bounds.extend({ lat: v.lat, lng: v.lng }));
      map.fitBounds(bounds, { top: 80, right: 360, bottom: 80, left: 80 });
      window.google.maps.event.addListenerOnce(map, 'idle', () => {
        // Land a little closer than a bare fit — one notch in, capped so a tight
        // cluster doesn't rocket to street level and a spread fleet still nudges in.
        const z = map.getZoom() || 6;
        map.setZoom(Math.min(z, 13));
      });
      return true;
    },
    [vehicles],
  );

  const onMapLoad = useCallback(
    (map) => {
      const firstMap = !hasLoadedMapRef.current;
      hasLoadedMapRef.current = true;
      mapRef.current = map;
      const initialZ = map.getZoom();
      if (typeof initialZ === 'number') {
        setMapZoom(Math.floor(initialZ));
      }
      // Offer actions for a location only on the map's context menu gesture.
      mapClickListenerRef.current?.remove();
      mapClickListenerRef.current = map.addListener('contextmenu', (e) => {
        if (!e.latLng) return;
        if (e.placeId) e.stop();
        const dom = e.domEvent;
        onMapClickRef.current?.({
          lat: e.latLng.lat(),
          lng: e.latLng.lng(),
          placeId: e.placeId || null,
          x: dom?.clientX ?? null,
          y: dom?.clientY ?? null,
        });
      });
      mapZoomListenerRef.current?.remove();
      mapZoomListenerRef.current = map.addListener('zoom_changed', () => {
        const z = map.getZoom();
        if (typeof z === 'number') {
          // Layers only need zoom thresholds; leave gesture animation to Google.
          setMapZoom(Math.floor(z));
        }
      });
      // Try fitting to visible vehicles immediately; if positions haven't loaded
      // yet, the auto-fit effect below handles it once they arrive.
      if (firstMap && fitToFleetVehicles(map)) {
        didAutoFitRef.current = true;
      }
    },
    [fitToFleetVehicles],
  );

  /**
   * The visible map box, read only when the map goes idle.
   * Panning fires many change events; asking for places on each one would
   * flood the endpoint, so the box is sampled once the map settles.
   */
  // Detach the map click listener with the map.
  useEffect(
    () => () => {
      mapClickListenerRef.current?.remove();
      mapZoomListenerRef.current?.remove();
    },
    [],
  );

  const onMapIdle = useCallback(() => {
    const map = mapRef.current;
    if (!map || !window.google) return;
    const bounds = map.getBounds();
    if (!bounds) return;
    const ne = bounds.getNorthEast();
    const sw = bounds.getSouthWest();
    setMapBounds([sw.lat(), sw.lng(), ne.lat(), ne.lng()]);
  }, []);

  // Reframe when the filter changes or vehicle focus closes. Stream updates
  // keep the user's camera once the current overview has been fitted.
  useEffect(() => {
    const scopeChanged = overviewScopeRef.current !== fleetScope;
    const selectionCleared = overviewSelectionRef.current != null && selectedId == null;
    overviewScopeRef.current = fleetScope;
    overviewSelectionRef.current = selectedId;
    if (scopeChanged || selectionCleared) didAutoFitRef.current = false;
    if (didAutoFitRef.current || !mapRef.current || selectedId || suspendFollow) return;
    if (fitToFleetVehicles(mapRef.current)) {
      didAutoFitRef.current = true;
    }
  }, [fitToFleetVehicles, selectedId, fleetScope, suspendFollow]);

  // Pan / focus when selected vehicle changes
  useEffect(() => {
    if (
      replayState.on ||
      isTrailVisible ||
      suspendFollow ||
      !selectedVehicle ||
      !selectedVehicle.hasFix ||
      !mapRef.current
    )
      return;
    const map = mapRef.current;
    const center = { lat: selectedVehicle.lat, lng: selectedVehicle.lng };
    if (zoomedSelectionRef.current === selectedVehicle.id) {
      // Live update of the truck we're already following: glide along.
      map.panTo(center);
      return;
    }
    // A NEW vehicle was picked: recenter on it in one camera move. panTo +
    // setZoom must not be paired here — setZoom cancels panTo's animation, so
    // the map zoomed in on the previous spot and seemed to "stay there".
    // Never zoom back out if the user is already closer in.
    zoomedSelectionRef.current = selectedVehicle.id;
    const zoom = Math.max(map.getZoom() || 5, 14);
    if (typeof map.moveCamera === 'function') {
      map.moveCamera({ center, zoom });
    } else {
      map.setCenter(center);
      map.setZoom(zoom);
    }
  }, [selectedVehicle, replayState.on, isTrailVisible, suspendFollow]);

  // Clearing the selection re-arms the gentle zoom, so re-picking the same
  // vehicle later zooms in again.
  useEffect(() => {
    if (!selectedId) zoomedSelectionRef.current = null;
  }, [selectedId]);

  const {
    selectedStatusColor,
    trailCoords,
    trailKm,
    trailSegments,
    tripLegend,
    fallbackSingleColor,
    replayPtsCoords,
    replayCurrentPos,
    replayCurrentTs,
    replayRunPaths,
    replayRoadLayers,
    replayBaseLayers,
    replaySpeed,
  } = useTrailGeometry({
    selectedVehicle,
    trailPoints,
    rawTrailPoints,
    trips,
    replayState,
    roadTrail,
  });

  // Cache habitual halts for the selected plate.
  const loadHabitualHalts = useCallback(
    async (plate) => {
      if (!plate) return;
      if (habitualHaltsLoadedFor === plate && habitualHalts.length > 0) return;
      setHabitualHaltsLoading(true);
      try {
        const data = await LiveTrackingService.getHabitualHalts(plate);
        const records = data?.records ?? data?.data?.records ?? [];
        setHabitualHalts(Array.isArray(records) ? records : []);
        setHabitualHaltsLoadedFor(plate);
      } catch {
        setHabitualHalts([]);
        setHabitualHaltsLoadedFor(plate);
      } finally {
        setHabitualHaltsLoading(false);
      }
    },
    [habitualHaltsLoadedFor, habitualHalts.length],
  );

  // A different vehicle needs its own halts.
  useEffect(() => {
    setHabitualHaltsLoadedFor(null);
    setHabitualHalts([]);
    setIsHabitualHaltsVisible(false);
  }, [selectedId]);

  const toggleHabitualHalts = useCallback(
    async (v) => {
      if (isHabitualHaltsVisible) {
        setIsHabitualHaltsVisible(false);
        return;
      }
      if (!v?.plate) return;
      await loadHabitualHalts(v.plate);
      setIsHabitualHaltsVisible(true);
    },
    [isHabitualHaltsVisible, loadHabitualHalts],
  );

  const toggleTrail = useCallback(
    async (vehicle) => {
      if (isTrailVisible && !replayState.on) {
        trailHistory.hide();
        return;
      }
      if (replayState.on) exitReplay();
      await trailHistory.load(vehicle);
    },
    [isTrailVisible, replayState.on, exitReplay, trailHistory],
  );

  const zoomBy = useCallback((step) => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom() ?? 5;
    const smooth =
      map.getRenderingType?.() === 'RASTER' &&
      map.get?.('isFractionalZoomEnabled') &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!smooth) {
      map.setZoom(zoom + step);
      return;
    }
    const pending = zoomButtonTarget.current;
    const baseZoom =
      pending?.animation && pending.animation === map.__cameraAnim ? pending.zoom : zoom;
    const mapType = map.mapTypes.get(map.getMapTypeId());
    const minZoom = map.get('minZoom') ?? mapType?.minZoom ?? 0;
    const maxZoom = map.get('maxZoom') ?? mapType?.maxZoom ?? 20;
    const targetZoom = Math.min(maxZoom, Math.max(minZoom, baseZoom + step));
    if (targetZoom === baseZoom) return;
    if (targetZoom === zoom) {
      map.__cameraAnim = null;
      return;
    }
    animateCamera(map, { zoom: targetZoom }, { duration: 160 });
    zoomButtonTarget.current = { zoom: targetZoom, animation: map.__cameraAnim };
  }, []);
  const handleZoomIn = useCallback(() => zoomBy(1), [zoomBy]);
  const handleZoomOut = useCallback(() => zoomBy(-1), [zoomBy]);

  const cancelZoom = useCallback(() => {
    const map = mapRef.current;
    const pending = zoomButtonTarget.current;
    if (map && pending?.animation && map.__cameraAnim === pending.animation)
      map.__cameraAnim = null;
  }, []);

  const triggerMapResize = useCallback(() => {
    if (mapRef.current && window.google) {
      window.google.maps.event.trigger(mapRef.current, 'resize');
    }
  }, []);

  return {
    mapRef,
    mapZoom,
    mapBounds,
    onMapIdle,
    mapOptions,
    onMapLoad,
    trailLoading,
    isTrailVisible,
    trailPoints,
    rawTrailPoints,
    trips,
    planStops,
    trailSegments,
    tripLegend,
    fallbackSingleColor,
    roadTrail,
    replayState,
    setReplayState,
    selectedStatusColor,
    trailCoords,
    trailKm,
    replayPtsCoords,
    replayCurrentPos,
    replayCurrentTs,
    replayRunPaths,
    replayRoadLayers,
    replayBaseLayers,
    replaySpeed,
    toggleTrail,
    trailSelection: trailHistory.selection,
    trailNotice: trailHistory.notice,
    loadTrail: trailHistory.load,
    enterReplay,
    exitReplay,
    handleZoomIn,
    handleZoomOut,
    cancelZoom,
    triggerMapResize,
    habitualHalts,
    habitualHaltsLoading,
    isHabitualHaltsVisible,
    toggleHabitualHalts,
    congestion,
    congestionLoading,
    congestionNotice,
    isCongestionVisible,
    toggleCongestion,
    segmentByTrip,
    setSegmentByTrip,
  };
}
