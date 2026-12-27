import { mapPlaceIcon } from '../../LiveTracking/mapPlaceIcon.js';
import { useEffect, useRef, useState } from 'react';
import DataTooltip from '../../../components/ui/DataTooltip.jsx';
import { decodePolyline6 } from '../../../lib/polyline6.js';
import { ROUTE_CASING, routeColor, routeOpacity, routeWidth } from '../model/routes.js';
import { legEndTitle } from '../intelligence/model/siteSummary.js';
import { effectiveType } from '../intelligence/model/siteType.js';
import typeStyle from '../intelligence/placeTypes.js';
import { kmLabel, minutesLabel } from '../intelligence/model/unitLabels.js';

const pattern = (source, color) =>
  source === 'DRIVEN'
    ? []
    : [
        {
          icon: {
            path: source === 'ENGINE' ? 'M 0,-1 0,1' : 'M 0,0 0,0.1',
            strokeColor: color,
            strokeOpacity: 1,
            scale: source === 'ENGINE' ? 3 : 2,
          },
          offset: '0',
          repeat: source === 'ENGINE' ? '16px' : '10px',
        },
      ];

/** Retain map objects across hover/selection updates. All objects and listeners are detached on exit. */
export default function RouteLayer({
  map,
  lines,
  sites,
  selectedId,
  hoveredId,
  onPick,
  onHover,
  onSite,
  isDark,
  detail,
  showEngine,
  zoom,
  neutral = false,
  dimmed = false,
}) {
  const objects = useRef([]);
  const callbacks = useRef({ onPick, onHover, onSite });
  callbacks.current = { onPick, onHover, onSite };
  const [tooltip, setTooltip] = useState(null);
  const ink = isDark ? '#e2e8f0' : '#1e293b';
  const land = isDark ? ROUTE_CASING.dark : ROUTE_CASING.light;

  useEffect(() => {
    if (!map) return undefined;
    const max = Math.max(1, ...lines.map((l) => l.runs));
    const records = [];
    const listeners = [];
    // Lines come sorted from the least to the most driven, so each one's band
    // lies over the quieter routes and under its own line.
    for (const [index, line] of lines.filter((l) => !l.legs[0].inPlant).entries()) {
      const zIndex = 2 * index + 1;
      const color = neutral ? (isDark ? '#60a5fa' : '#2563eb') : routeColor(line.runs, isDark);
      const width = neutral
        ? Math.min(4, Math.max(2, 2 + (line.runs / max) * 2))
        : routeWidth(line.runs, max);
      for (const path of line.segments) {
        const casing = new window.google.maps.Polyline({
          map,
          path,
          strokeColor: land,
          strokeWeight: width + 3,
          strokeOpacity: 0,
          clickable: false,
          zIndex: zIndex - 1,
        });
        const visible = new window.google.maps.Polyline({
          map,
          path,
          strokeColor: color,
          strokeWeight: width,
          strokeOpacity: line.source === 'DRIVEN' ? 0.75 : 0,
          clickable: false,
          icons: pattern(line.source, color),
          zIndex,
        });
        const hit = new window.google.maps.Polyline({
          map,
          path,
          strokeWeight: Math.max(14, width),
          strokeOpacity: 0,
          zIndex,
        });
        listeners.push(hit.addListener('click', () => callbacks.current.onPick(line.id)));
        listeners.push(hit.addListener('mouseover', () => callbacks.current.onHover(line.id)));
        listeners.push(
          hit.addListener('mousemove', (event) => {
            const e = event.domEvent;
            if (!e) return;
            const rect = map.getDiv().getBoundingClientRect();
            setTooltip({
              line,
              x: Math.max(8, Math.min(rect.width - 240, e.clientX - rect.left + 12)),
              y: Math.max(8, e.clientY - rect.top - 65),
            });
          }),
        );
        listeners.push(
          hit.addListener('mouseout', () => {
            callbacks.current.onHover(null);
            setTooltip(null);
          }),
        );
        records.push({ line, visible, hit, casing, color, zIndex });
      }
    }
    objects.current = records;
    return () => {
      listeners.forEach((l) => l.remove());
      records.forEach(({ visible, hit, casing }) => {
        visible.setMap(null);
        hit.setMap(null);
        casing.setMap(null);
      });
      objects.current = [];
      setTooltip(null);
    };
  }, [map, lines, isDark, land, neutral]);

  useEffect(() => {
    const max = Math.max(1, ...lines.map((l) => l.runs));
    for (const obj of objects.current) {
      const selected = obj.line.legs.some((l) => String(l._id) === selectedId);
      const hovered = obj.line.legs.some((l) => String(l._id) === hoveredId);
      const active = selected || hovered;
      // The Track backdrop keeps its own flat, quiet look.
      const opacity = !neutral
        ? routeOpacity({
            runs: obj.line.runs,
            max,
            active,
            otherSelected: Boolean(selectedId),
            lines: lines.length,
          })
        : active
          ? 1
          : selectedId || dimmed
            ? 0.25
            : hoveredId
              ? 0.9
              : 0.8;
      const icons = pattern(obj.line.source, obj.color).map((i) => ({
        ...i,
        icon: { ...i.icon, strokeOpacity: opacity },
      }));
      obj.visible.setOptions({
        strokeOpacity: obj.line.source === 'DRIVEN' ? opacity : 0,
        icons,
        zIndex: selected ? 10002 : hovered ? 9001 : obj.zIndex,
      });
      const quiet = neutral ? !selected : opacity < 0.5;
      obj.casing.setOptions({
        strokeOpacity: quiet ? 0 : 1,
        zIndex: selected ? 10001 : hovered ? 9000 : obj.zIndex - 1,
      });
      obj.hit.setOptions({ zIndex: selected ? 10005 : hovered ? 9002 : obj.zIndex });
    }
  }, [selectedId, hoveredId, lines, isDark, neutral, dimmed]);

  useEffect(() => {
    // Track has its own places layer; end-point dots and in-plant counts here only add stray digits.
    if (!map || neutral) return undefined;
    const counts = new Map();
    const plantCounts = new Map();
    for (const line of lines)
      for (const leg of line.legs)
        for (const id of new Set([String(leg.fromSiteId), String(leg.toSiteId)])) {
          counts.set(id, (counts.get(id) || 0) + leg.traversals);
          if (leg.inPlant) plantCounts.set(id, (plantCounts.get(id) || 0) + 1);
        }
    const max = Math.max(1, ...counts.values());
    const busiest = new Set(
      [...counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([id]) => id),
    );
    const markers = [];
    const listeners = [];
    for (const [id, count] of counts) {
      const site = sites.get(id);
      if (!site || !Number.isFinite(site.lat) || !Number.isFinite(site.lng)) continue;
      const plant = plantCounts.get(id) || 0;
      const type = effectiveType(site).type;
      const size = Math.round(22 + 8 * Math.sqrt(count / max) + (plant ? 4 : 0));
      const marker = new window.google.maps.Marker({
        map,
        position: { lat: site.lat, lng: site.lng },
        title: `${legEndTitle(site)}${plant ? ` · ${plant} in-plant legs` : ''}`,
        icon: {
          ...mapPlaceIcon({ type }, { size, color: typeStyle(type).color, hollow: Boolean(plant) }),
          labelOrigin: new window.google.maps.Point(size / 2, -8),
        },
        label: plant
          ? { text: String(plant), color: ink, fontSize: '11px' }
          : zoom >= 11 || (zoom >= 8 && busiest.has(id))
            ? {
                text: legEndTitle(site),
                color: ink,
                className: isDark ? 'ph-route-label is-dark' : 'ph-route-label',
                fontSize: '11px',
              }
            : null,
        zIndex: 11000,
      });
      listeners.push(marker.addListener('click', () => callbacks.current.onSite(id)));
      markers.push(marker);
    }
    return () => {
      listeners.forEach((l) => l.remove());
      markers.forEach((m) => m.setMap(null));
    };
  }, [map, lines, sites, zoom, isDark, ink, land, neutral]);

  // Selected direction uses its own geometry (including detail) over the shared pair.
  useEffect(() => {
    if (!map || !selectedId) return undefined;
    const line = lines.find((l) => l.legs.some((leg) => String(leg._id) === selectedId));
    const leg = line?.legs.find((l) => String(l._id) === selectedId);
    if (!leg || leg.inPlant) return undefined;
    const selectedDetail = detail?._id === selectedId ? detail : null;
    const paths = selectedDetail?.path?.geomSegments?.length
      ? selectedDetail.path.geomSegments.map(decodePolyline6)
      : leg.segments;
    const color = routeColor(line.runs, isDark);
    const strokes = paths.map(
      (path) =>
        new window.google.maps.Polyline({
          map,
          path,
          strokeColor: color,
          strokeWeight: routeWidth(line.runs, Math.max(1, ...lines.map((l) => l.runs))),
          strokeOpacity: leg.path?.source === 'DRIVEN' ? 1 : 0,
          icons: [
            ...pattern(leg.path?.source, color),
            {
              icon: {
                path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                scale: 2,
                strokeColor: color,
                fillColor: color,
                fillOpacity: 1,
              },
              offset: '60px',
              repeat: '120px',
            },
          ],
          zIndex: 10003,
          clickable: false,
        }),
    );
    if (showEngine && selectedDetail?.engine?.geom)
      strokes.push(
        new window.google.maps.Polyline({
          map,
          path: decodePolyline6(selectedDetail.engine.geom),
          strokeOpacity: 0,
          icons: pattern('ENGINE', isDark ? '#94a3b8' : '#64748b'),
          zIndex: 10004,
          clickable: false,
        }),
      );
    const points = paths.flat();
    const pins = points.length
      ? [points[0], points[points.length - 1]].map(
          (position, i) =>
            new window.google.maps.Marker({
              map,
              position,
              label: i ? 'B' : 'A',
              zIndex: 12000,
              title: i ? 'End' : 'Start',
            }),
        )
      : [];
    return () => {
      strokes.forEach((p) => p.setMap(null));
      pins.forEach((p) => p.setMap(null));
    };
  }, [map, lines, selectedId, detail, showEngine, isDark]);

  if (!tooltip) return null;
  const stats = tooltip.line.legs[0].stats;
  const sourceText =
    tooltip.line.source === 'NONE'
      ? 'Straight-line link'
      : tooltip.line.source === 'ENGINE'
        ? 'Likely road (engine)'
        : 'Road our trucks drove';
  return (
    <div className="ph-route-tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
      <DataTooltip
        role="tooltip"
        label={`${tooltip.line.legs[0].title}${tooltip.line.legs.length > 1 ? ' (both directions)' : ''}`}
        value={`${tooltip.line.runs} ${tooltip.line.runs === 1 ? 'pass' : 'passes'}`}
        details={[
          `Usual ${minutesLabel(stats?.minutes?.p50)} · ${kmLabel(stats?.km?.p50)}`,
          sourceText,
        ]}
      />
    </div>
  );
}
