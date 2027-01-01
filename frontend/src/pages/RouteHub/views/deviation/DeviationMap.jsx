import { useEffect, useMemo } from 'react';
import { L, useLeafletMap, useLayerGroup, pinIcon } from '../../routeHubMap';
import { mapModel } from './deviationMapModel.js';
import { deviationDetailModel } from './deviationDetailModel.js';
import { LAYER_COLOUR } from './deviationLayers.js';
import { cssToken } from '../../../../utils/redesign/tone';

const STYLE = {
  usual: { color: LAYER_COLOUR.usual, weight: 4, opacity: 0.85, lineCap: 'round' },
  // The part of the usual road the detour skipped.
  bypassed: { color: LAYER_COLOUR.usual, weight: 7, opacity: 0.85, lineCap: 'round' },
  trip: { color: LAYER_COLOUR.trip, weight: 3, opacity: 0.8, lineCap: 'round' },
};

const MARKER = {
  pickup: ['#187A32', 'building', 24],
  drop: ['#1E1E20', 'pin', 24],
  exit: ['#C56200', 'alert', 22],
  maxOff: ['#C2323A', 'target', 22],
  rejoin: ['#187A32', 'check', 22],
};

/**
 * The usual road, the trip as driven (Whole trip only), and the part that
 * came off the usual road, bottom to top.
 */
export default function DeviationMap({ detail, zoom }) {
  const { containerRef, mapRef } = useLeafletMap({ preferCanvas: true });

  const detourColour = useMemo(() => cssToken('--rd-detour', LAYER_COLOUR.detour), []);

  useLayerGroup(
    mapRef,
    (group) => {
      const model = mapModel(detail);
      if (!model) return;
      const redesigned = deviationDetailModel(detail, null);

      model.usualLines.forEach((line) => L.polyline(line, STYLE.usual).addTo(group));
      if (model.bypassed.length > 1) L.polyline(model.bypassed, STYLE.bypassed).addTo(group);
      if (zoom === 'trip') {
        [...model.approach, ...model.laden].forEach((line) =>
          L.polyline(line, STYLE.trip).addTo(group),
        );
      }
      if (model.driven.length > 1)
        L.polyline(model.driven, {
          color: model.judged ? detourColour : LAYER_COLOUR.unjudged,
          weight: 4,
          opacity: 0.9,
          dashArray: '2 8',
          lineCap: 'round',
        }).addTo(group);

      // The stops while off the usual road: facts, pinned where they were.
      if (model.judged)
        redesigned.stopsDuring.forEach((stop) => {
          if (stop.lat == null || stop.lng == null) return;
          L.circleMarker([stop.lat, stop.lng], {
            radius: 6,
            color: '#ffffff',
            weight: 2,
            fillColor: detourColour,
            fillOpacity: 1,
          })
            .bindTooltip(
              textTip(
                `${stop.placeName ?? 'Stopped'}${stop.durationMin != null ? ` · ${stop.durationMin} min` : ''}`,
              ),
              { direction: 'top', offset: [0, -10] },
            )
            .addTo(group);
        });

      model.markers
        .filter((m) => model.judged || !['exit', 'maxOff', 'rejoin'].includes(m.kind))
        .forEach((m) => {
          const [color, glyph, size] = MARKER[m.kind];
          L.marker(m.at, { icon: pinIcon(color, glyph, size), title: m.label })
            .bindTooltip(textTip(m.label), { direction: 'top', offset: [0, -10] })
            .addTo(group);
        });
    },
    [detail, detourColour, zoom],
  );

  useEffect(() => {
    const map = mapRef.current;
    const points = mapModel(detail)?.bounds?.[zoom];
    if (!map || !points || !points.length) return;
    map.flyToBounds(L.latLngBounds(points), { padding: [50, 50], duration: 0.6, maxZoom: 14 });
  }, [detail, zoom, mapRef]);

  return <div className="lmap" ref={containerRef} />;
}

// Place names come from data: set them as text so the tooltip never parses them as HTML.
function textTip(label) {
  const el = document.createElement('span');
  el.textContent = label == null ? '' : String(label);
  return el;
}
