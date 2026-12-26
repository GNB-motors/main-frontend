import { formatDuration, formatIst } from '../../utils/redesign/format';
import { gapMinutes, isGapEvent } from './trackPlayback';
import { percentAtTime } from './trackTimeScale';

/**
 * trackTimelineModel — what the Track timeline draws and what each colour means.
 *
 * One colour, one meaning: purple is a stop and nothing else, so the run to
 * the next pickup uses the same teal as it has on the map.
 */

/** The bar itself: which leg the truck was on. */
export const LEG_STYLES = {
  LADEN: { label: 'Loaded', color: 'var(--rd-leg-loaded)' },
  EMPTY: { label: 'Empty', color: 'var(--rd-leg-empty)' },
  REPOSITION: { label: 'To next pickup', color: 'var(--rd-leg-reposition)' },
  UNKNOWN: { label: 'No trip', color: 'var(--rd-leg-unknown)' },
};

export const STOP_STYLE = { label: 'Stop', color: 'var(--rd-stopped)' };

/** The markers above the bar. The shapes are the ones the map uses. */
export const EVENT_STYLES = {
  OVERSPEED: { label: 'Overspeed', color: '#ef4444', shape: 'circle' },
  DETOUR: { label: 'Detour', color: 'var(--rd-detour)', shape: 'diamond' },
  FUEL_FILL: { label: 'Fuel fill', color: '#16a34a', shape: 'circle' },
  FUEL_DROP: { label: 'Fuel drop', color: '#ea580c', shape: 'circle' },
  HARSH: { label: 'Harsh driving', color: 'var(--rd-watch)', shape: 'circle' },
  GPS_GAP: { label: 'No GPS', color: 'var(--rd-offline)', shape: 'square' },
};
const OTHER_EVENT = { label: 'Event', color: 'var(--rd-ink-3)', shape: 'circle' };

const ms = (value) => new Date(value).getTime();
const list = (value) => (Array.isArray(value) ? value : []);

export const eventKind = (event) => (isGapEvent(event) ? 'GPS_GAP' : event.kind);
export const eventStyle = (kind) => EVENT_STYLES[kind] ?? OTHER_EVENT;

function eventTitle(event) {
  const minutes = isGapEvent(event) ? gapMinutes(event) : null;
  const what = isGapEvent(event)
    ? `No GPS${minutes ? ` for ${formatDuration(minutes)}` : ''}`
    : event.text || eventStyle(event.kind).label;
  return `${what} · ${formatIst(event.at)}`;
}

/** The legs as strips on the bar, in percent. */
export function legStrips(segments, span) {
  if (!span) return [];
  return list(segments)
    .filter((segment) => segment.kind !== 'GAP')
    .map((segment) => {
      const left = percentAtTime(span, segment.fromT);
      return {
        key: `${segment.kind}-${segment.fromT}`,
        left,
        width: percentAtTime(span, segment.toT) - left,
        color: (LEG_STYLES[segment.kind] ?? LEG_STYLES.UNKNOWN).color,
      };
    });
}

/** The stops that overlap the bar, each as wide as it lasted. */
export function stopBlocks(stops, span) {
  if (!span) return [];
  return list(stops)
    .filter((stop) => ms(stop.endAt) > span.from && ms(stop.startAt) < span.to)
    .map((stop) => {
      const left = percentAtTime(span, stop.startAt);
      const name = stop.place?.name?.trim() || 'Stop';
      return {
        key: stop.id ?? stop.startAt,
        // A stop that began before the first fix is reached at the first fix.
        at: new Date(Math.max(span.from, ms(stop.startAt))),
        left,
        width: percentAtTime(span, stop.endAt) - left,
        title: `${name} · ${formatDuration(stop.durationMin)} · from ${formatIst(stop.startAt)}`,
      };
    });
}

/** One marker per event, in percent. */
export function eventMarkers(events, span) {
  if (!span) return [];
  return list(events)
    .filter((event) => Number.isFinite(ms(event.at)))
    .map((event) => ({
      kind: eventKind(event),
      at: new Date(event.at),
      left: percentAtTime(span, event.at),
      title: eventTitle(event),
    }));
}

/** What a group of markers says: "4 events, 26 Nov, 6:10 am: Overspeed 3, No GPS 1". */
export function groupTitle(items) {
  if (items.length === 1) return items[0].title;
  const counts = new Map();
  items.forEach(({ kind }) => counts.set(kind, (counts.get(kind) ?? 0) + 1));
  const parts = [...counts].map(([kind, count]) => `${eventStyle(kind).label} ${count}`);
  return `${items.length} events from ${formatIst(items[0].at)}: ${parts.join(', ')}`;
}

/** The key: only the colours this drive really uses. */
export function timelineKey(track) {
  const segments = list(track?.segments);
  const legs = Object.keys(LEG_STYLES).filter((kind) => segments.some((s) => s.kind === kind));
  const kinds = new Set(list(track?.events).map(eventKind));
  return {
    legs: legs.map((kind) => ({ kind, ...LEG_STYLES[kind] })),
    marks: [
      ...(list(track?.stops).length ? [{ kind: 'STOP', shape: 'bar', ...STOP_STYLE }] : []),
      ...Object.keys(EVENT_STYLES)
        .filter((kind) => kinds.has(kind))
        .map((kind) => ({ kind, ...EVENT_STYLES[kind] })),
    ],
  };
}

/** Whether a moment falls inside a stretch with no GPS. */
export function isSilentAt(events, time) {
  const at = ms(time);
  return list(events).some(
    (event) => isGapEvent(event) && ms(event.at) < at && at < ms(event.endAt),
  );
}

/**
 * What the truck was doing at the playhead. Null when there is no fix, and
 * "No speed reading" when the fix has none: neither is a stopped truck.
 */
export function truckState(point, silent) {
  if (!point) return null;
  if (silent) return { kind: 'silent', label: 'No GPS' };
  if (point.speedKmh == null) return { kind: 'silent', label: 'No speed reading' };
  const kmh = Math.round(Number(point.speedKmh));
  if (point.speedKmh > 60) return { kind: 'overspeed', label: `Overspeed · ${kmh} km/h` };
  if (point.speedKmh > 3) return { kind: 'moving', label: `Moving · ${kmh} km/h` };
  if (point.ign === true) return { kind: 'idling', label: 'Idling · Engine ON' };
  return { kind: 'stopped', label: `Stopped · ${kmh} km/h` };
}
