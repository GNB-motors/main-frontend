/**
 * Google Maps polyline options for road trail layers (ROAD_INTELLIGENCE plan Task P4.9). Pure: the caller
 * passes window.google.maps.SymbolPath.CIRCLE as `symbolCircle` (0 in tests).
 * solid = on a road; dashed = inferred, low confidence, not yet certified or provisional fleet road;
 * dotted = GPS fixes not on a known road.
 */
const TONE_COLOR = { raw: '#64748b', inferred: '#94a3b8' };

const DASH_PATH = 'M 0,-1 0,1';

/**
 * The white edge under a line, so the route stands out on the satellite map too.
 * Dashes get dashes: a guess never looks like a road. Null for dots.
 */
export function casingOptions(layer) {
  const edge = { strokeColor: '#ffffff', strokeOpacity: 0.9 };
  if (layer.pattern === 'solid') {
    return { ...edge, strokeWeight: 8, zIndex: 0, clickable: false };
  }
  if (layer.pattern !== 'dashed') return null;
  return {
    strokeOpacity: 0,
    zIndex: 0,
    clickable: false,
    icons: [
      {
        icon: { path: DASH_PATH, ...edge, strokeWeight: 6, scale: 3 },
        offset: '0',
        repeat: '14px',
      },
    ],
  };
}

export function polylineOptions(
  layer,
  { color = '#0284c7', fleetColor = '#7c3aed', symbolCircle = 0 } = {},
) {
  const stroke = layer.tone === 'fleet' ? fleetColor : TONE_COLOR[layer.tone] || color;
  if (layer.pattern === 'solid') {
    return { strokeColor: stroke, strokeOpacity: 0.95, strokeWeight: 4, zIndex: 3 };
  }
  if (layer.pattern === 'dashed') {
    return {
      strokeOpacity: 0,
      zIndex: 2,
      icons: [
        {
          icon: { path: DASH_PATH, strokeOpacity: 0.9, strokeColor: stroke, scale: 3 },
          offset: '0',
          repeat: '14px',
        },
      ],
    };
  }
  return {
    strokeOpacity: 0,
    zIndex: 1,
    icons: [
      {
        icon: {
          path: symbolCircle,
          fillOpacity: 0.9,
          fillColor: stroke,
          strokeOpacity: 0,
          scale: 2,
        },
        offset: '0',
        repeat: '10px',
      },
    ],
  };
}
