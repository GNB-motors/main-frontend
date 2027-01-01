import { haversineM, positionAt } from '../../lib/roadTrail';
import { bearingDegrees } from './geoMath';
import { isGapEvent } from './trackPlayback';

/**
 * trackPlayhead — where the replayed truck is at any moment, and how it moves.
 *
 * The truck glides: along the matched road where there is one, else in a
 * straight line between the two fixes around the moment. It does not glide
 * through a "no GPS" stretch, because nobody knows where it was: it waits at its
 * last fix and says so. The header of the timeline and the truck on the map read
 * the same answer.
 *
 * Pure maths: no React, no map objects.
 */

/** A shorter step is GPS jitter: it must not turn a parked truck around. */
const HEADING_MIN_M = 10;
/** How far ahead the road is read for the heading. */
const HEADING_AHEAD_MS = 10 * 1000;
/** At or below this the speed reading says "standing". */
const STANDING_KMH = 3;
/** The ground says "driving" only when it says so clearly. */
const DRIVEN_MIN_KMH = 5;
const DRIVEN_MIN_M = 100;

const ms = (value) => new Date(value).getTime();

const bearing = (a, b) => bearingDegrees([a.lat, a.lng], [b.lat, b.lng]);

/** The heading of every leg; a leg without a real move keeps the one before it. */
function legHeadings(points) {
  const headings = [];
  let last = null;
  for (let i = 1; i < points.length; i += 1) {
    if (haversineM(points[i - 1], points[i]) >= HEADING_MIN_M) {
      last = bearing(points[i - 1], points[i]);
    }
    headings.push(last);
  }
  // Parked before the first move: the truck already looks where it will go.
  const first = headings.find((heading) => heading !== null) ?? null;
  return headings.map((heading) => heading ?? first);
}

/** Everything the playhead needs, worked out once per track instead of per frame. */
export function buildPlayPath(points, events = [], roadLayers = []) {
  const list = Array.isArray(points) ? points : [];
  return {
    points: list,
    times: list.map((point) => ms(point.t)),
    headings: legHeadings(list),
    silences: (Array.isArray(events) ? events : [])
      .filter(isGapEvent)
      .map((event) => [ms(event.at), ms(event.endAt)])
      .filter(([from, to]) => to > from),
    roadLayers,
  };
}

/** The index of the last fix at or before a time; 0 before the first one. */
function lastIndexAt(times, at) {
  let lo = 0;
  let hi = times.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid] <= at) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * The speed at the playhead. Some boxes report 0 while the truck drives; when
 * the ground between the two fixes proves the drive, that speed is shown as an
 * estimate instead of a 0 that is not true.
 */
function speedOf(fix, meters, elapsedMs) {
  const kmh = elapsedMs > 0 ? (meters * 3600) / elapsedMs : 0;
  const says = fix.speedKmh ?? null;
  if ((says ?? 0) <= STANDING_KMH && meters >= DRIVEN_MIN_M && kmh > DRIVEN_MIN_KMH) {
    return { speedKmh: Math.round(kmh), estimated: true };
  }
  return { speedKmh: says, estimated: false };
}

/** The truck at a moment in time, or null when the track has no fix. */
export function playheadAt(path, at) {
  const { points, times, headings, silences, roadLayers } = path;
  const time = ms(at);
  if (!points.length || !Number.isFinite(time)) return null;

  const index = lastIndexAt(times, time);
  const fix = points[index];
  const next = points[index + 1];
  const base = {
    lat: fix.lat,
    lng: fix.lng,
    headingDeg: headings[Math.min(index, headings.length - 1)] ?? null,
    index,
    at: fix.t,
    speedKmh: fix.speedKmh ?? null,
    estimated: false,
    ign: fix.ign ?? null,
    silent: false,
  };
  // Before the first fix and after the last one the truck stands at that fix.
  if (!next || time < times[index]) return base;
  if (silences.some(([from, to]) => from < time && time < to)) return { ...base, silent: true };

  const elapsedMs = times[index + 1] - times[index];
  const share = elapsedMs > 0 ? (time - times[index]) / elapsedMs : 0;
  const meters = haversineM(fix, next);
  const moving = { ...base, ...speedOf(fix, meters, elapsedMs) };

  const road = positionAt(roadLayers, time);
  if (road) {
    const ahead = positionAt(roadLayers, time + HEADING_AHEAD_MS);
    const turned = ahead && haversineM(road, ahead) >= HEADING_MIN_M;
    return {
      ...moving,
      ...road,
      headingDeg: turned ? bearing(road, ahead) : base.headingDeg,
    };
  }
  return {
    ...moving,
    lat: fix.lat + (next.lat - fix.lat) * share,
    lng: fix.lng + (next.lng - fix.lng) * share,
  };
}
