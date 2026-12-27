import { describe, expect, it } from 'vitest';
import { haversineM } from '../../lib/roadTrail';
import { buildPlayPath, playheadAt } from './trackPlayhead';
import { truckState } from './trackTimelineModel';

const T0 = Date.parse('2026-12-11T04:00:00Z');
const at = (minute) => new Date(T0 + minute * 60000).toISOString();
const KM_NORTH = 1 / 111.195;

/** A fix `km` north of the yard. */
const fix = (minute, km, over = {}) => ({
  t: at(minute),
  lat: 22.5 + km * KM_NORTH,
  lng: 88.3,
  speedKmh: 30,
  ign: true,
  ...over,
});
const headAt = (points, minute, events, roads) =>
  playheadAt(buildPlayPath(points, events, roads), at(minute));

describe('where the replayed truck is', () => {
  it('glides between two fixes instead of hopping', () => {
    const points = [fix(0, 0), fix(4, 2)];
    expect(headAt(points, 1, []).lat).toBeCloseTo(22.5 + 0.5 * KM_NORTH, 5);
    expect(headAt(points, 3, []).lat).toBeCloseTo(22.5 + 1.5 * KM_NORTH, 5);
    expect(headAt(points, 1, []).headingDeg).toBeCloseTo(0, 1);
  });

  it('stands at the first fix before the drive and at the last one after it', () => {
    const points = [fix(0, 0), fix(4, 2)];
    expect(headAt(points, -30, []).lat).toBe(points[0].lat);
    expect(headAt(points, 30, []).lat).toBe(points[1].lat);
    expect(playheadAt(buildPlayPath([]), at(0))).toBeNull();
  });

  it('waits at the last fix while there is no GPS, and says so', () => {
    const points = [fix(0, 0), fix(60, 30)];
    const gap = [{ kind: 'GPS_GAP', at: at(0), endAt: at(60) }];
    const head = headAt(points, 30, gap);
    expect(head).toMatchObject({ lat: points[0].lat, silent: true });
    expect(truckState(head).label).toBe('No GPS');
    expect(headAt(points, 60, gap)).toMatchObject({ lat: points[1].lat, silent: false });
  });

  it('follows the matched road, not the line between the fixes', () => {
    const points = [fix(0, 0), fix(10, 2)];
    const corner = { lat: 22.5, lng: 88.32 };
    const path = [{ lat: 22.5, lng: 88.3 }, corner, { lat: points[1].lat, lng: 88.32 }];
    const cum = [0, haversineM(path[0], corner)];
    cum.push(cum[1] + haversineM(corner, path[2]));
    const road = { kind: 'MATCHED', t0: T0, t1: T0 + 600000, marks: null, path, cum };
    const early = headAt(points, 2, [], [road]);
    expect(early.lat).toBeCloseTo(22.5, 6);
    expect(early.lng).toBeGreaterThan(88.305);
    expect(early.headingDeg).toBeCloseTo(90, 0);
    expect(headAt(points, 9, [], [road]).headingDeg).toBeCloseTo(0, 0);
  });

  it('does not turn a parked truck around on GPS jitter', () => {
    const jitter = [fix(0, 0), fix(5, 2), fix(10, 1.996), fix(15, 1.999)];
    expect(headAt(jitter, 12, []).headingDeg).toBeCloseTo(0, 1);
  });
});

describe('the speed at the playhead', () => {
  it('counts it from the ground when the box says 0 while the truck drives', () => {
    const head = headAt([fix(0, 0, { speedKmh: 0 }), fix(2, 1, { speedKmh: 0 })], 1, []);
    expect(head).toMatchObject({ speedKmh: 30, estimated: true });
    expect(truckState(head)).toEqual({ kind: 'moving', label: 'Moving · ≈ 30 km/h' });
  });

  it('keeps the reading of a truck that really stands', () => {
    const head = headAt([fix(0, 0, { speedKmh: 0 }), fix(2, 0.02, { speedKmh: 0 })], 1, []);
    expect(head).toMatchObject({ speedKmh: 0, estimated: false });
    expect(truckState(head).kind).toBe('idling');
  });

  it('says when the fix has no speed instead of a 0', () => {
    const head = headAt([fix(0, 0, { speedKmh: null }), fix(2, 0, { speedKmh: null })], 1, []);
    expect(truckState(head).label).toBe('No speed reading');
  });
});
