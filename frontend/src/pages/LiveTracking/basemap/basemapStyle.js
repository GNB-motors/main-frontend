import fleetZoomPlaces from './fleet-zoom-places.json';

const outlineSource = 'survey-of-india-outline';
const imagerySource = 'preview-imagery';
const fleetPlacesSource = 'preview-fleet-zoom-places';
const landmarkClasses = [
  'fuel',
  'hospital',
  'pharmacy',
  'police',
  'parking',
  'restaurant',
  'college',
  'school',
  'place_of_worship',
  'park',
  'grocery',
  'attraction',
  'lodging',
];
const isLandmark = [
  'any',
  ...['class', 'subclass'].map((key) => ['in', ['get', key], ['literal', landmarkClasses]]),
];
export const PUBLIC_LANDMARK_SOURCE = 'tracking-local-landmarks';
const EMPTY_LANDMARKS = { type: 'FeatureCollection', features: [] };

export function landmarkLabelData(places) {
  return {
    type: 'FeatureCollection',
    features: places.flatMap(({ name, lat, lng }) => {
      if (!name || name === 'Unnamed place' || !Number.isFinite(lat) || !Number.isFinite(lng))
        return [];
      if (
        !/\p{Script=Latin}/u.test(name) ||
        /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(name)
      )
        return [];
      return [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lng, lat] },
          properties: { name },
        },
      ];
    }),
  };
}

// OpenMapTiles provides a Latin-script name alongside the local-script name.
// Only fall back to the generic name when the source marks it as Latin.
const englishName = [
  'case',
  ['has', 'name:nonlatin'],
  ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ''],
  ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name_en'], ['get', 'name'], ''],
];

export function createBasemapStyle(
  baseStyle,
  outlineUrl,
  imagery,
  satellite,
  landmarkData = EMPTY_LANDMARKS,
) {
  const poiSource = baseStyle.layers.find((layer) => layer['source-layer'] === 'poi')?.source;
  const layers = baseStyle.layers
    .filter((layer) => layer['source-layer'] !== 'boundary')
    .map((layer) => {
      if (layer.type !== 'symbol' || !layer.layout?.['text-field']) return layer;
      const usesRoadNumber = layer.id.includes('shield');
      const isTown = layer.id === 'label_town';
      const isPoi = layer['source-layer'] === 'poi';
      return {
        ...layer,
        ...(isPoi
          ? { filter: layer.filter ? ['all', layer.filter, ['!', isLandmark]] : ['!', isLandmark] }
          : {}),
        ...(isTown ? { minzoom: Math.min(layer.minzoom ?? 0, 6) } : {}),
        layout: {
          ...layer.layout,
          ...(usesRoadNumber ? {} : { 'text-field': englishName }),
        },
        ...(satellite
          ? {
              paint: {
                ...layer.paint,
                'text-color': '#fff',
                'text-halo-color': '#182630',
                'text-halo-width': 1.5,
              },
            }
          : {}),
      };
    });

  const labelStart = layers.findIndex((layer) => layer.type === 'symbol');
  // These sample cities are available in the provider's higher-zoom tiles.
  // Our display tile build should include them directly at fleet zoom.
  const fleetPlaces = {
    id: fleetPlacesSource,
    source: fleetPlacesSource,
    type: 'symbol',
    minzoom: 6,
    maxzoom: 7,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 13,
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
      'text-radial-offset': 0.35,
    },
    paint: {
      'text-color': satellite ? '#fff' : '#161b22',
      'text-halo-color': satellite ? '#182630' : '#fff',
      'text-halo-width': 1.25,
    },
  };
  const landmarkLayout = {
    'text-font': ['Noto Sans Regular'],
    'text-size': 13,
    'text-max-width': 13,
    'text-padding': 5,
  };
  const landmarkPaint = {
    'text-color': satellite ? '#fff' : '#243044',
    'text-halo-color': satellite ? '#15212a' : '#fff',
    'text-halo-width': 1.6,
  };
  const localLandmarks = {
    id: PUBLIC_LANDMARK_SOURCE,
    source: PUBLIC_LANDMARK_SOURCE,
    type: 'symbol',
    minzoom: 10,
    maxzoom: 14,
    layout: { ...landmarkLayout, 'text-field': ['get', 'name'] },
    paint: landmarkPaint,
  };
  if (poiSource) {
    layers.splice(labelStart, 0, {
      id: 'tracking-landmarks',
      type: 'symbol',
      source: poiSource,
      'source-layer': 'poi',
      minzoom: 14,
      filter: isLandmark,
      layout: {
        ...landmarkLayout,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 100],
        'text-field': englishName,
      },
      paint: landmarkPaint,
    });
  }
  const roadSource = baseStyle.layers.find(
    (layer) => layer.type === 'line' && layer['source-layer'] === 'transportation',
  )?.source;
  const satelliteRoads = roadSource
    ? [
        {
          id: 'tracking-satellite-roads',
          type: 'line',
          source: roadSource,
          'source-layer': 'transportation',
          minzoom: 7,
          filter: [
            'all',
            [
              'in',
              ['get', 'class'],
              ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']],
            ],
            ['!=', ['get', 'brunnel'], 'tunnel'],
          ],
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': [
              'match',
              ['get', 'class'],
              ['motorway', 'trunk'],
              '#ec873f',
              'primary',
              '#f3ac70',
              '#ebd2ac',
            ],
            'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.55, 12, 1.5, 16, 2.8],
            'line-opacity': 0.84,
          },
        },
      ]
    : [];
  const boundary = {
    id: outlineSource,
    source: outlineSource,
    type: 'line',
    paint: {
      'line-color': satellite ? '#ffe5aa' : '#665487',
      'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1, 8, 2],
    },
  };
  return {
    ...baseStyle,
    sources: {
      ...baseStyle.sources,
      [PUBLIC_LANDMARK_SOURCE]: { type: 'geojson', data: landmarkData },
      [fleetPlacesSource]: { type: 'geojson', data: fleetZoomPlaces },
      [outlineSource]: {
        type: 'geojson',
        data: outlineUrl,
        attribution:
          '<a href="https://surveyofindia.gov.in/pages/outline-maps-of-india">Survey of India</a>',
      },
      ...(satellite ? { [imagerySource]: imagery } : {}),
    },
    layers: satellite
      ? [
          { id: imagerySource, type: 'raster', source: imagerySource },
          ...satelliteRoads,
          boundary,
          fleetPlaces,
          localLandmarks,
          ...layers.filter((layer) => layer.type === 'symbol'),
        ]
      : [
          ...layers.slice(0, labelStart),
          boundary,
          fleetPlaces,
          localLandmarks,
          ...layers.slice(labelStart),
        ],
  };
}
