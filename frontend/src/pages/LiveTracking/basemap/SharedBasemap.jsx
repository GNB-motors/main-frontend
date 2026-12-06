import { useEffect, useMemo, useRef } from 'react';
import { landmarkLabelData, PUBLIC_LANDMARK_SOURCE } from './basemapStyle.js';
import { fetchBasemapStyle, trackingBasemapStyle, TrackingBasemapRenderer } from './renderer.js';

const NO_LANDMARKS = [];
const TRACKING_BASEMAP_ID = 'gnb-tracking-basemap';

function readCamera(googleMap) {
  const center = googleMap.getCenter();
  const zoom = googleMap.getZoom();
  if (!center || !Number.isFinite(zoom)) return null;
  // Google's world is 256px at zoom 0. MapLibre's is 512px.
  return { center: [center.lng(), center.lat()], zoom: zoom - 1 };
}

export default function SharedBasemap({ googleMap, satellite, onReady, landmarks = NO_LANDMARKS }) {
  const latestMode = useRef(satellite);
  latestMode.current = satellite;
  const data = useMemo(() => landmarkLabelData(landmarks), [landmarks]);
  const latestData = useRef(data);
  latestData.current = data;
  const setMode = useRef(null);
  const setLandmarks = useRef(null);

  useEffect(() => {
    const maps = window.google.maps;
    const mapElement = googleMap.getDiv();
    const container = document.createElement('div');
    container.className = 'tracking-shared-basemap';
    container.dataset.trackingBasemap = 'loading';
    // Keep the backdrop out of Google's panes, which slide and scale mid-gesture.
    mapElement.before(container);
    const request = new AbortController();
    let renderer;
    let camera;
    let frame = null;
    let needsResize = false;
    let ready = false;

    function syncView() {
      frame = null;
      if (!renderer) return;
      if (needsResize) {
        renderer.resize();
        needsResize = false;
      }
      const next = readCamera(googleMap);
      if (
        !next ||
        (camera?.zoom === next.zoom &&
          camera.center[0] === next.center[0] &&
          camera.center[1] === next.center[1])
      )
        return;
      camera = next;
      renderer.jumpTo(next);
    }

    function scheduleSync() {
      if (frame === null) frame = requestAnimationFrame(syncView);
    }

    const movement = googleMap.addListener('bounds_changed', scheduleSync);
    const observer = new ResizeObserver(() => {
      needsResize = true;
      scheduleSync();
    });
    observer.observe(mapElement);

    async function load() {
      try {
        const style = await fetchBasemapStyle(
          AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
        );
        if (request.signal.aborted) return;
        camera = readCamera(googleMap);
        renderer = new TrackingBasemapRenderer({
          container,
          ...camera,
          style: trackingBasemapStyle(style, latestMode.current, latestData.current),
          interactive: false,
          attributionControl: { compact: true },
          minZoom: -1,
          pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
          trackResize: false,
        });
        setLandmarks.current = () =>
          renderer.getSource(PUBLIC_LANDMARK_SOURCE)?.setData(latestData.current);
        renderer.on('style.load', setLandmarks.current);
        setMode.current = (next) =>
          renderer.setStyle(trackingBasemapStyle(style, next, latestData.current));
        renderer.once('idle', () => {
          ready = true;
          container.dataset.trackingBasemap = 'ready';
          googleMap.mapTypes.set(TRACKING_BASEMAP_ID, {
            name: 'GNB basemap',
            tileSize: new maps.Size(256, 256),
            maxZoom: 20,
            getTile: (_coordinate, _zoom, ownerDocument) => ownerDocument.createElement('div'),
          });
          onReady(googleMap, TRACKING_BASEMAP_ID);
        });
        scheduleSync();
      } catch {
        // The original basemap stays available when the preview style or WebGL fails.
        container.remove();
      }
    }

    load();
    return () => {
      request.abort();
      movement.remove();
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
      renderer?.remove();
      container.remove();
      setMode.current = null;
      setLandmarks.current = null;
      if (ready) onReady(googleMap, null);
    };
  }, [googleMap, onReady]);

  useEffect(() => {
    setMode.current?.(satellite);
  }, [satellite]);

  useEffect(() => {
    setLandmarks.current?.();
  }, [data]);

  return null;
}
