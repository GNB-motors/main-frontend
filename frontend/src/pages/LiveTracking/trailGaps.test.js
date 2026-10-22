import { describe, it, expect } from 'vitest';
import {
  splitTrailIntoRuns,
  todayRoutesToLayer,
  gapDescription,
  gapMidpoint,
  gapPolylineOptions,
  formatGapDistance,
  formatGapDuration,
  describeLayer,
} from './trailGaps.js';

/* The property under test: ground we did NOT observe is drawn as a gap, labelled
 * as a gap, and never quietly turned into a road. */

const at = (minutesAgo, lat, lng = 88.3) => ({
  eventDateTime: new Date(Date.UTC(2026, 6, 29, 12, minutesAgo)).toISOString(),
  latitude: lat,
  longitude: lng,
  gap: false,
  gapReason: null,
  tripId: null,
});

describe('formatGapDistance', () => {
  it('is honest about what it knows — unknown stays unknown', () => {
    expect(formatGapDistance(null)).toBe('unknown distance');
    expect(formatGapDistance(420)).toBe('420 m');
    expect(formatGapDistance(12400)).toBe('12.4 km');
  });
});

describe('formatGapDuration', () => {
  it('renders minutes and hours, and refuses to invent one', () => {
    expect(formatGapDuration(30000)).toBe('<1 m');
    expect(formatGapDuration(42 * 60000)).toBe('42 m');
    expect(formatGapDuration(65 * 60000)).toBe('1 h 05 m');
    expect(formatGapDuration(null)).toBeNull();
    expect(formatGapDuration(-5)).toBeNull();
  });
});

describe('gapDescription', () => {
  it('never calls a missing stretch a route or a path', () => {
    const d = gapDescription({ meters: 12400, durationMs: 65 * 60000, reason: 'long_leg' });
    expect(d).toContain('Missing stretch');
    expect(d).toContain('12.4 km');
    expect(d).toContain('1 h 05 m');
    expect(d).toMatch(/longer straight leg/i);
    expect(d).not.toMatch(/\broute\b|\bpath\b|\bdrove\b/i);
  });

  it('falls back to a plain reason for one it does not know', () => {
    expect(gapDescription({ meters: 100, durationMs: null, reason: 'made_up' })).toContain(
      'no fixes reported',
    );
  });
});

describe('splitTrailIntoRuns', () => {
  it('returns nothing for an empty trail', () => {
    expect(splitTrailIntoRuns([])).toEqual({ runs: [], gaps: [] });
    expect(splitTrailIntoRuns(null)).toEqual({ runs: [], gaps: [] });
  });

  it('keeps an unbroken trail as one run and reports no gaps', () => {
    const { runs, gaps } = splitTrailIntoRuns([at(3, 22.5), at(2, 22.501), at(1, 22.502)]);
    expect(gaps).toEqual([]);
    expect(runs).toHaveLength(1);
    expect(runs[0].coords).toHaveLength(3);
  });

  it('cuts a gap out of the middle and never lets it become a run', () => {
    const points = [at(5, 22.5), at(4, 22.501), at(3, 23.5), at(2, 23.501), at(1, 23.502)];
    points[2].gap = true;
    points[2].gapReason = 'long_leg';
    points[2].gapMeters = 111_000;
    points[2].gapDurationMs = 3 * 60000;

    const { runs, gaps } = splitTrailIntoRuns(points);

    expect(gaps).toHaveLength(1);
    expect(gaps[0].reason).toBe('long_leg');
    expect(gaps[0].from.lat).toBe(22.501);
    expect(gaps[0].to.lat).toBe(23.5);
    expect(runs).toHaveLength(2);
    // The fix that closed the gap was OBSERVED, so it opens the next run.
    expect(runs[0].coords[runs[0].coords.length - 1].lat).toBe(22.501);
    expect(runs[1].coords[0].lat).toBe(23.5);
    // ...and no single run spans the hole.
    expect(runs[0].coords.every((c) => c.lat < 23)).toBe(true);
    expect(runs[1].coords.every((c) => c.lat >= 23.5)).toBe(true);
  });

  it('starts a new run when the trip changes', () => {
    const points = [at(4, 22.4), at(3, 22.5), at(2, 22.501), at(1, 23.5)];
    points[2].tripId = 't1';
    points[3].tripId = 't1';
    const { runs } = splitTrailIntoRuns(points);
    expect(runs.map((r) => r.tripId)).toEqual([null, 't1']);
  });

  it('drops a lone fix rather than rendering a stub that looks like a road', () => {
    const points = [at(2, 22.5), at(1, 23.5)];
    points[1].gap = true;
    const { runs, gaps } = splitTrailIntoRuns(points);
    expect(gaps).toHaveLength(1);
    expect(runs).toHaveLength(0);
  });

  it('ignores fixes without coordinates', () => {
    const { runs } = splitTrailIntoRuns([at(2, 22.5), { latitude: null, longitude: null }, at(1, 22.501)]);
    expect(runs[0].coords).toHaveLength(2);
  });
});

describe('gapPolylineOptions', () => {
  it('is dashed — that is the whole visual contract', () => {
    const o = gapPolylineOptions('#DC2626');
    expect(o.strokeColor).toBe('#DC2626');
    expect(Array.isArray(o.icons)).toBe(true);
    expect(o.icons[0].repeat).toMatch(/px$/);
    expect(o.icons[0].icon.path).toBeTruthy();
  });
});

describe('gapMidpoint', () => {
  it('sits between the two observed endpoints', () => {
    const m = gapMidpoint({ from: { lat: 22, lng: 88 }, to: { lat: 24, lng: 90 } });
    expect(m).toEqual({ lat: 23, lng: 89 });
    expect(gapMidpoint({ to: { lat: 1, lng: 1 } })).toBeNull();
  });
});

/* ── the fleet layer ─────────────────────────────────────────────────────── */

const PAYLOAD = {
  totalCount: 900,
  truncated: true,
  simplifyMeters: 30,
  gapProfile: { legMetersP95: 500 },
  vehicles: [
    {
      registrationNumber: 'REG1',
      pointCount: 400,
      segments: [{ tripId: 'a1', coords: [{ lat: 22.5, lng: 88.3 }, { lat: 22.6, lng: 88.3 }] }],
      gaps: [
        {
          from: { lat: 22.6, lng: 88.3 },
          to: { lat: 24.6, lng: 88.3 },
          meters: 223_000,
          durationMs: 3_600_000,
          reason: 'long_leg',
        },
      ],
    },
    {
      registrationNumber: 'REG2',
      pointCount: 12,
      segments: [],
      gaps: [],
    },
  ],
};

describe('todayRoutesToLayer', () => {
  const layer = todayRoutesToLayer(PAYLOAD, (i) => ['#187A32', '#2563EB'][i]);

  it('keeps observed lines and missing stretches in SEPARATE lists', () => {
    expect(layer.lines).toHaveLength(1);
    expect(layer.gapLines).toHaveLength(1);
    expect(layer.lines[0].coords).toHaveLength(2);
    expect(layer.gapLines[0].to.lat).toBe(24.6);
  });

  it('never invents a line for a vehicle with nothing to draw', () => {
    expect(layer.lines.some((l) => l.registrationNumber === 'REG2')).toBe(false);
  });

  it('summarises honestly, truncation included', () => {
    expect(layer.summary).toMatchObject({
      vehicleCount: 2,
      segmentCount: 1,
      gapCount: 1,
      truncated: true,
      totalCount: 900,
    });
    expect(layer.summary.gapProfile).toEqual({ legMetersP95: 500 });
  });

  it('survives an empty or malformed payload without throwing', () => {
    for (const p of [null, {}, { vehicles: 'nope' }]) {
      const l = todayRoutesToLayer(p, () => '#000');
      expect(l.lines).toEqual([]);
      expect(l.gapLines).toEqual([]);
      expect(l.summary.vehicleCount).toBe(0);
    }
  });

  it('reports gapProfile null rather than a made-up cut', () => {
    expect(todayRoutesToLayer({ vehicles: [] }, () => '#000').summary.gapProfile).toBeNull();
  });

  it('drops half-drawn segments instead of rendering a one-point road', () => {
    const l = todayRoutesToLayer(
      { vehicles: [{ registrationNumber: 'R', segments: [{ coords: [{ lat: 1, lng: 1 }] }], gaps: [] }] },
      () => '#000',
    );
    expect(l.lines).toHaveLength(0);
  });
});

describe('describeLayer', () => {
  it('always counts the missing stretches separately from the observed ones', () => {
    const text = describeLayer(todayRoutesToLayer(PAYLOAD, () => '#000').summary);
    expect(text).toContain('2 vehicles');
    expect(text).toContain('1 stretch observed');
    expect(text).toContain('1 missing');
    expect(text).toContain('partial');
  });

  it('says so when there is simply nothing today', () => {
    expect(describeLayer(todayRoutesToLayer({}, () => '#000').summary)).toBe('No routes recorded today.');
  });
});