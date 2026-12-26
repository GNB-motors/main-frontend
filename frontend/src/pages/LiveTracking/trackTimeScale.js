import { formatIstDate } from '../../utils/redesign/format';
import { startOfIstDay } from './trackUrlModel';

/**
 * trackTimeScale — the one scale of the Track timeline.
 *
 * Everything on the bar (markers, stops, playhead, hover, clicks, keys and the
 * covered distance) is placed by time through these functions. Fixes are not
 * evenly spaced in time, so placing anything by its position in the list puts
 * it hours away from the moment it stands for.
 *
 * Pure maths: no React, no DOM.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** A parked truck reports about twice an hour, so a shorter lag is normal. */
const RANGE_EDGE_SLACK_MS = 45 * 60 * 1000;

const ms = (value) => new Date(value).getTime();

/** The time the bar covers: first fix to last fix. Null when there is no bar. */
export function trackSpan(points) {
  const list = Array.isArray(points) ? points : [];
  if (!list.length) return null;
  const from = ms(list[0].t);
  const to = ms(list[list.length - 1].t);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return { from, to, length: Math.max(1, to - from) };
}

/** Where a time sits on the bar, 0 to 100. A time outside it sits at the edge. */
export function percentAtTime(span, time) {
  const at = ms(time);
  if (!span || !Number.isFinite(at)) return 0;
  return Math.min(100, Math.max(0, ((at - span.from) / span.length) * 100));
}

/** The time at a place on the bar. */
export function timeAtPercent(span, percent) {
  if (!span) return null;
  const share = Math.min(100, Math.max(0, percent)) / 100;
  return new Date(span.from + span.length * share);
}

/** The next (or previous) recorded fix from a time; the edge when there is none. */
export function stepFix(points, time, direction) {
  const list = Array.isArray(points) ? points : [];
  if (!list.length) return null;
  const at = ms(time);
  if (direction > 0) {
    const next = list.find((point) => ms(point.t) > at);
    return new Date((next ?? list[list.length - 1]).t);
  }
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (ms(list[i].t) < at) return new Date(list[i].t);
  }
  return new Date(list[0].t);
}

function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, s)));
}

/**
 * The distance driven by any moment, as a lookup.
 *
 * The points may be thinned, so their own sum is a little short of the drive.
 * They give the SHAPE (how much of the drive was done by then) and the
 * summary's `totalKm` gives the size, so the end of the bar always reads the
 * same distance as the footer. Nothing is added across a "no GPS" stretch: the
 * summary does not measure those either.
 */
export function buildDistance(points, events, totalKm) {
  const list = Array.isArray(points) ? points : [];
  const total = Number(totalKm);
  if (!list.length || totalKm == null || !Number.isFinite(total)) return null;
  const silentUntil = new Set(
    (Array.isArray(events) ? events : [])
      .filter((event) => event.kind === 'GPS_GAP' && event.endAt)
      .map((event) => ms(event.endAt)),
  );
  const times = [ms(list[0].t)];
  const sums = [0];
  for (let i = 1; i < list.length; i += 1) {
    const at = ms(list[i].t);
    times.push(at);
    sums.push(sums[i - 1] + (silentUntil.has(at) ? 0 : distanceKm(list[i - 1], list[i])));
  }
  return { times, sums, total };
}

/** Kilometres driven by a moment, or null when the drive has no distance. */
export function coveredKmAt(distance, time) {
  const at = ms(time);
  if (!distance || !Number.isFinite(at)) return null;
  const { times, sums, total } = distance;
  const last = times.length - 1;
  if (at >= times[last]) return total;
  if (at <= times[0] || !(sums[last] > 0)) return 0;
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= at) lo = mid;
    else hi = mid;
  }
  const leg = times[hi] - times[lo];
  const inLeg = leg > 0 ? (at - times[lo]) / leg : 0;
  return ((sums[lo] + (sums[hi] - sums[lo]) * inLeg) / sums[last]) * total;
}

/**
 * Markers that would sit on top of each other, as one marker with a count.
 * `markers` carry `left` in percent; `gapPx` is the room one marker needs.
 */
export function groupMarkers(markers, barPx, gapPx) {
  const sorted = [...(markers ?? [])].sort((a, b) => a.left - b.left);
  const groups = [];
  sorted.forEach((marker) => {
    const group = groups[groups.length - 1];
    if (group && ((marker.left - group.left) / 100) * barPx < gapPx) group.items.push(marker);
    else groups.push({ left: marker.left, items: [marker] });
  });
  return groups;
}

/**
 * The IST midnights inside the bar. Every one gets a line; a label only where
 * there is room for it.
 */
export function dayTicks(span, barPx, labelPx) {
  if (!span) return [];
  const midnights = [];
  for (let at = startOfIstDay(new Date(span.from)).getTime(); at < span.to; at += DAY_MS) {
    if (at > span.from) midnights.push(at);
  }
  const dayPx = (DAY_MS / span.length) * barPx;
  const every = Math.max(1, Math.ceil(labelPx / Math.max(1, dayPx)));
  return midnights.map((at, index) => {
    const left = percentAtTime(span, at);
    const roomPx = (Math.min(left, 100 - left) / 100) * barPx;
    return {
      at,
      left,
      label: index % every === 0 && roomPx >= labelPx / 2 ? formatIstDate(at) : null,
    };
  });
}

/**
 * Where the chosen range and the recorded drive part ways: the last fix when
 * the range runs on after it, the first fix when the range starts before it.
 * A range that ends in the future is only judged up to `now`.
 */
export function rangeEdges(span, { from, to, now = new Date() } = {}) {
  if (!span) return { startsLate: null, endsEarly: null };
  const rangeTo = to ? Math.min(ms(to), ms(now)) : null;
  return {
    startsLate: from && span.from - ms(from) > RANGE_EDGE_SLACK_MS ? new Date(span.from) : null,
    endsEarly:
      rangeTo != null && rangeTo - span.to > RANGE_EDGE_SLACK_MS ? new Date(span.to) : null,
  };
}
