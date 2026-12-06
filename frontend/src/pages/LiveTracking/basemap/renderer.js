import { Map, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import outlineUrl from './india-outline.geojson?url';
import { createBasemapStyle } from './basemapStyle.js';

setWorkerUrl(workerUrl);

const styleUrl =
  import.meta.env.VITE_TRACKING_VECTOR_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty';
const imagery = {
  type: 'raster',
  tileSize: 256,
  maxzoom: 19,
  tiles: [
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  ],
  attribution: 'Imagery © Esri, Maxar, Earthstar Geographics and the GIS User Community',
};

export async function fetchBasemapStyle(signal) {
  const response = await fetch(styleUrl, { signal });
  if (!response.ok) throw new Error(`Vector style request failed (${response.status})`);
  return response.json();
}

export function trackingBasemapStyle(style, satellite, landmarkData) {
  return createBasemapStyle(style, outlineUrl, imagery, satellite, landmarkData);
}

export { Map as TrackingBasemapRenderer };
