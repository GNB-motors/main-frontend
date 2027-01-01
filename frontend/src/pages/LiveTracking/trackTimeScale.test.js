import { describe, expect, it } from 'vitest';
import {
  buildDistance,
  coveredKmAt,
  dayTicks,
  groupMarkers,
  percentAtTime,
  rangeEdges,
  stepFix,
  timeAtPercent,
  trackSpan,
} from './trackTimeScale';

// Fixes are not evenly spaced: a burst of ten in the first ten minutes, then
// one after a long park. Half the list is not half the time.
const T0 = Date.parse('2026-12-25T00:00:00+05:30');
const at = (min) => new Date(T0 + min * 60000).toISOString();
const points = [
  ...Array.from({ length: 11 }, (_, i) => ({ t: at(i), lat: 22 + i * 0.01, lng: 88 })),
  { t: at(600), lat: 22.1, lng: 88 },
  { t: at(1000), lat: 22.3, lng: 88 },
];
const span = trackSpan(points);

describe('the time scale', () => {
  it('goes from a time to a place and back to the same time', () => {
    [0, 7, 333, 600, 1000].forEach((min) => {
      expect(timeAtPercent(span, percentAtTime(span, at(min))).getTime()).toBeCloseTo(
        T0 + min * 60000,
        -1,
      );
    });
    expect(percentAtTime(span, at(500))).toBe(50);
  });

  it('keeps a time outside the drive at the edge', () => {
    expect(percentAtTime(span, at(-60))).toBe(0);
    expect(percentAtTime(span, at(2000))).toBe(100);
  });

  it('has no scale without points', () => {
    expect(trackSpan([])).toBeNull();
    expect(percentAtTime(null, at(0))).toBe(0);
    expect(timeAtPercent(null, 50)).toBeNull();
  });

  it('steps to the neighbouring fix in time and stops at the ends', () => {
    expect(stepFix(points, at(300), 1).toISOString()).toBe(at(600));
    expect(stepFix(points, at(300), -1).toISOString()).toBe(at(10));
    expect(stepFix(points, at(1000), 1).toISOString()).toBe(at(1000));
    expect(stepFix(points, at(0), -1).toISOString()).toBe(at(0));
  });
});

describe('covered distance', () => {
  it('follows the road, not the number of fixes', () => {
    const distance = buildDistance(points, [], 33.4);
    expect(coveredKmAt(distance, at(0))).toBe(0);
    // A third of the way is driven in the first ten minutes, and none while parked.
    expect(coveredKmAt(distance, at(10))).toBeCloseTo(33.4 / 3, 1);
    expect(coveredKmAt(distance, at(599))).toBeCloseTo(33.4 / 3, 1);
    expect(coveredKmAt(distance, at(1000))).toBe(33.4);
  });

  it('adds nothing across a stretch with no GPS, as the summary does', () => {
    const gap = [{ kind: 'GPS_GAP', at: at(600), endAt: at(1000) }];
    const distance = buildDistance(points, gap, 11.1);
    expect(coveredKmAt(distance, at(999))).toBeCloseTo(11.1, 5);
  });

  it('is unknown when the summary has no distance', () => {
    expect(coveredKmAt(buildDistance(points, [], null), at(10))).toBeNull();
  });
});

describe('markers', () => {
  it('groups only the ones that would overlap', () => {
    const groups = groupMarkers(
      [{ left: 50 }, { left: 10 }, { left: 10.5 }, { left: 11 }],
      800,
      16,
    );
    expect(groups.map((g) => [g.left, g.items.length])).toEqual([
      [10, 3],
      [50, 1],
    ]);
    // The same markers on a wider bar have room.
    expect(groupMarkers([{ left: 10 }, { left: 12.5 }], 800, 16)).toHaveLength(2);
  });
});

describe('day marks', () => {
  const month = trackSpan([{ t: at(1) }, { t: at(29 * 1440 + 1050) }]);

  it('marks every IST midnight and labels only as many as fit', () => {
    const ticks = dayTicks(month, 800, 56);
    expect(ticks).toHaveLength(29);
    expect(new Date(ticks[0].at).toISOString()).toBe('2026-12-25T18:30:00.000Z');
    const labels = ticks.filter((tick) => tick.label);
    expect(labels.length).toBeGreaterThan(5);
    labels.slice(1).forEach((tick, i) => {
      expect(((tick.left - labels[i].left) / 100) * 800).toBeGreaterThanOrEqual(56);
    });
  });

  it('has none inside a single day', () => {
    expect(dayTicks(trackSpan([{ t: at(10) }, { t: at(700) }]), 800, 56)).toEqual([]);
  });
});

describe('the edges of the range', () => {
  it('says when the truck stopped reporting before the range ended', () => {
    const edges = rangeEdges(span, { from: at(0), to: at(1101), now: at(5000) });
    expect(edges.endsEarly.toISOString()).toBe(at(1000));
    expect(edges.startsLate).toBeNull();
  });

  it('says when the first fix is well after the start', () => {
    expect(rangeEdges(span, { from: at(-600), to: at(1000) }).startsLate.toISOString()).toBe(at(0));
  });

  it('does not count the part of the range that has not happened yet', () => {
    expect(rangeEdges(span, { from: at(0), to: at(3000), now: at(1010) }).endsEarly).toBeNull();
  });
});
