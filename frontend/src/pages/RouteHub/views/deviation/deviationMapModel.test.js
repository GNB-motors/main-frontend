import { describe, it, expect } from 'vitest';
import { mapModel, padBounds, splitTrack, timelineModel } from './deviationMapModel';

// Wall-clock times in India, whatever zone the test runs in.
const T = (h, m = 0) => new Date(Date.UTC(2026, 9, 14, h - 5, m - 30)).toISOString();
const fix = (h, m, lat, lng, extra = {}) => ({
  eventDateTime: T(h, m),
  latitude: lat,
  longitude: lng,
  ...extra,
});

describe('splitTrack', () => {
  it('splits at the pickup departure and joins the two lines', () => {
    const pts = [fix(8, 0, 1, 1), fix(9, 0, 2, 2), fix(10, 0, 3, 3), fix(11, 0, 4, 4)];
    const { approach, laden } = splitTrack(pts, new Date(T(9, 30)).getTime());
    expect(approach).toEqual([
      [
        [1, 1],
        [2, 2],
      ],
    ]);
    expect(laden).toEqual([
      [
        [2, 2],
        [3, 3],
        [4, 4],
      ],
    ]);
  });

  it('never draws across a GPS gap', () => {
    const pts = [
      fix(10, 0, 1, 1),
      fix(10, 5, 2, 2),
      fix(12, 0, 5, 5, { break: true }),
      fix(12, 5, 6, 6),
    ];
    const { laden } = splitTrack(pts, null);
    expect(laden).toHaveLength(2);
    expect(laden[1][0]).toEqual([5, 5]);
  });

  it('drops fixes without coordinates and lines of one point', () => {
    const pts = [fix(10, 0, null, 1), fix(10, 5, 2, 2)];
    expect(splitTrack(pts, null).laden).toEqual([]);
  });
});

const detail = {
  event: { _id: 'e1', maxOffKm: 6.24, startedAt: T(13, 0), endedAt: T(13, 40) },
  detour: {
    exitPoint: { lat: 22.5, lng: 88.3, at: T(12, 58) },
    maxOffPoint: { lat: 22.55, lng: 88.45, at: T(13, 20) },
    rejoinPoint: { lat: 22.6, lng: 88.4, at: T(13, 42) },
    path: [
      { lat: 22.52, lng: 88.4, at: T(13, 0) },
      { lat: 22.55, lng: 88.45, at: T(13, 20) },
    ],
  },
  corridor: {
    band: [
      { lat: 22.5, lng: 88.3 },
      { lat: null, lng: 1 },
    ],
    line: [
      { lat: 22.5, lng: 88.3 },
      { lat: 22.6, lng: 88.4 },
    ],
  },
  trip: {
    pickup: { name: 'Plant A', lat: 22.4, lng: 88.2, departedAt: T(12, 0) },
    drops: [{ name: 'Durgapur Site', lat: 22.7, lng: 88.5, arrivedAt: T(15, 0) }],
  },
  track: {
    from: T(10, 0),
    to: T(15, 0),
    points: [fix(11, 0, 22.3, 88.1), fix(12, 0, 22.4, 88.2), fix(14, 0, 22.6, 88.4)],
  },
};

describe('mapModel', () => {
  const m = mapModel(detail);

  it('draws the detour from where it left to where it came back', () => {
    expect(m.detour[0]).toEqual([22.5, 88.3]);
    expect(m.detour[m.detour.length - 1]).toEqual([22.6, 88.4]);
    expect(m.detour).toHaveLength(4);
  });

  it('marks the pickup, the drop and the three detour points with readable labels', () => {
    expect(m.markers.map((x) => x.kind)).toEqual(['pickup', 'drop', 'exit', 'maxOff', 'rejoin']);
    expect(m.markers.find((x) => x.kind === 'maxOff').label).toBe(
      'Farthest point: 6.2 km off the usual route',
    );
    expect(m.markers.find((x) => x.kind === 'exit').label).toBe('Left the usual route · 12:58');
  });

  it('zooms to the detour by default and has a whole-trip view', () => {
    expect(m.bounds.detour[0][0]).toBeLessThan(22.5);
    expect(m.bounds.detour[1][0]).toBeGreaterThan(22.6);
    expect(m.bounds.trip.length).toBeGreaterThan(m.detour.length);
    expect(m.band).toEqual([[22.5, 88.3]]);
    expect(m.usualLines).toEqual([
      [
        [22.5, 88.3],
        [22.6, 88.4],
      ],
    ]);
  });

  it('draws the whole usual route, the part the detour bypassed marked', () => {
    // Out and back: it left and returned next to the same vertex, so the
    // bypassed part alone would be a dot under the pins.
    const line = Array.from({ length: 11 }, (_, i) => ({ lat: 22.4 + i * 0.02, lng: 88.3 }));
    const out = (lat) => ({ lat, lng: 88.3, at: T(13) });
    const corridor = { band: [], line };
    const back = mapModel({
      ...detail,
      event: { ...detail.event, extraKmBasis: 'ROUTE' },
      corridor,
      detour: { ...detail.detour, exitPoint: out(22.5), rejoinPoint: out(22.501) },
    });
    expect(back.usualLines).toEqual([line.map((p) => [p.lat, p.lng])]);
    expect(back.bypassed).toEqual([]);

    const through = mapModel({
      ...detail,
      event: { ...detail.event, extraKmBasis: 'ROUTE' },
      corridor,
      detour: { ...detail.detour, exitPoint: out(22.44), rejoinPoint: out(22.54) },
    });
    expect(through.usualLines[0]).toHaveLength(11);
    expect(through.bypassed[0][0]).toBeCloseTo(22.44);
    expect(through.bypassed).toHaveLength(6);

    // Measured against a straight line: the ends are not on this route.
    const chord = mapModel({
      ...detail,
      event: { ...detail.event, extraKmBasis: 'CHORD' },
      corridor,
      detour: { ...detail.detour, exitPoint: out(22.44), rejoinPoint: out(22.54) },
    });
    expect(chord.bypassed).toEqual([]);
  });

  it('road-engine roads that do not touch stay separate lines', () => {
    const usualRouteLines = [
      [
        [22.5, 88.3],
        [22.52, 88.32],
      ],
      [
        [23.4, 88.9],
        [23.42, 88.92],
      ],
    ];
    const out = mapModel({
      ...detail,
      roadEngine: { usualRoute: usualRouteLines.flat(), usualRouteLines },
    });
    expect(out.usualLines).toEqual(usualRouteLines);
    expect(out.judged).toBe(true);
  });

  it('no usual-route line on a corridor built before it existed', () => {
    const result = mapModel({ ...detail, corridor: { band: [] } });
    expect(result.usualLines).toEqual([]);
    expect(result.judged).toBe(false);
    expect(result.drivenIsRaw).toBe(true);
  });

  it('keeps both the nested usual road and raw driven fixes for comparison', () => {
    const result = mapModel({
      ...detail,
      roadEngine: {
        usualRoute: [
          [22.5, 88.3],
          [22.6, 88.4],
        ],
        geometry: {
          offRoute: [
            [22.5, 88.3],
            [22.55, 88.45],
            [22.6, 88.4],
          ],
        },
      },
    });
    expect(result.judged).toBe(true);
    expect(result.usualLines[0]).toHaveLength(2);
    expect(result.driven).toHaveLength(3);
    expect(result.drivenIsRaw).toBe(true);
  });

  it('a run outside any trip draws its context track as one neutral line', () => {
    const out = mapModel({ ...detail, trip: null });
    expect(out.approach).toEqual([]);
    expect(out.laden).toHaveLength(1);
    expect(out.markers.map((x) => x.kind)).toEqual(['exit', 'maxOff', 'rejoin']);
  });

  it('old events without geometry fall back to the trip bounds', () => {
    const out = mapModel({ ...detail, detour: { path: [] } });
    expect(out.detour).toEqual([]);
    expect(out.bounds.detour).toContainEqual([22.3, 88.1]);
  });

  it('fits the detour and nearby road, excluding a distant road excursion', () => {
    const out = mapModel({
      ...detail,
      roadEngine: {
        usualRoute: [
          [22.5, 88.3],
          [25, 90],
          [22.6, 88.4],
        ],
      },
    });
    expect(out.bounds.detour[0][0]).toBeLessThan(22.5);
    expect(out.bounds.detour[1][0]).toBeGreaterThan(22.6);
    expect(out.bounds.detour[1][0]).toBeLessThan(25);
  });
});

describe('padBounds', () => {
  it('pads valid points and ignores invalid coordinates', () => {
    const [southwest, northeast] = padBounds([
      [22.5, 88.3],
      [22.6, 88.4],
      [null, 88.4],
    ]);
    expect(southwest[0]).toBeCloseTo(22.5 - 2 / 111.32, 5);
    expect(northeast[0]).toBeCloseTo(22.6 + 2 / 111.32, 5);
    expect(padBounds([])).toEqual([]);
  });
});

describe('timelineModel', () => {
  it('does not place an outside run on the linked trip', () => {
    const tl = timelineModel({
      ...detail,
      event: { ...detail.event, startedAt: T(16), endedAt: T(17) },
    });
    expect(tl.outsideTrip).toBe(true);
    expect(tl.bands).toEqual([]);
  });
  it('places the loaded stretch and every detour of the trip on one bar', () => {
    const tl = timelineModel(detail, [
      { _id: 'e0', startedAt: T(11, 0), endedAt: T(11, 15) },
      detail.event,
    ]);
    expect(tl.ladenLeft).toBeCloseTo(40);
    expect(tl.bands.map((b) => [b.id, b.current])).toEqual([
      ['e0', false],
      ['e1', true],
    ]);
    expect(tl.bands[1].left).toBeCloseTo(60);
    expect(tl.bands[1].width).toBeCloseTo((40 / 300) * 100);
  });

  it('adds the selected event when the feed page does not hold it', () => {
    const tl = timelineModel(detail, []);
    expect(tl.bands.map((b) => b.id)).toEqual(['e1']);
  });

  it('nothing to draw without a track window', () => {
    expect(timelineModel({ ...detail, track: null })).toBeNull();
  });
});
