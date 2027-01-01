import { describe, expect, it } from 'vitest';
import {
  canUndoRegion,
  regionRoles,
  regionSpread,
  regionTitle,
  regionWhy,
  sketchCircles,
} from './regionRows.js';

const member = (id, over = {}) => ({
  _id: id,
  name: null,
  locality: { label: `Unmarked, near Test Nagar ${id}` },
  siteType: 'UNKNOWN',
  lat: 23,
  lng: 87,
  radiusM: 100,
  visits: 10,
  ...over,
});

describe('a group of stop points in words', () => {
  it('is never named by a count while a member has a label', () => {
    const region = { memberCount: 5, members: [member('A'), member('B')] };
    expect(regionTitle(region)).toBe('Near Test Nagar A');
    expect(regionTitle({ ...region, name: 'Test Plant' })).toBe('Test Plant');
    // The busiest point has no label, the next one does.
    const bare = member('A', { locality: null });
    expect(regionTitle({ memberCount: 2, members: [bare, member('B')] })).toBe('Near Test Nagar B');
    expect(regionTitle({ memberCount: 2, members: [bare] })).toBe('2 stop points without a name');
  });

  it('says how many points lie how far apart', () => {
    expect(regionSpread({ memberCount: 5, diameterM: 889.4 })).toBe('5 stop points within 889 m');
    expect(regionSpread({ memberCount: 2, diameterM: 1150 })).toBe('2 stop points within 1.1 km');
    expect(regionSpread({ memberCount: 2 })).toBe('2 stop points');
    expect(regionSpread({})).toBe('—');
  });

  it('gives the reason as a sentence, never the score behind it', () => {
    const near = regionWhy({ evidence: 'SPATIAL', coVisitScore: 0.05 });
    expect(near).toBe('Close together. No truck was seen moving between them.');
    expect(regionWhy({ evidence: 'SHARED_POI', poi: { match: { name: 'Test Cement' } } })).toBe(
      'The map shows Test Cement around them.',
    );
    // An older backend sends no reason at all.
    expect(regionWhy({ coVisitScore: 0.05 })).not.toMatch(/0\.05/);
  });

  it('names what trucks do there', () => {
    expect(regionRoles({ roleSet: ['PICKUP', 'FUEL'] })).toBe('Pickup, fuel');
    expect(regionRoles({ roleSet: [] })).toBeNull();
  });

  it('offers undo only for an answer of a person', () => {
    expect(canUndoRegion({ status: 'REJECTED', decidedBy: 'MANAGER' })).toBe(true);
    expect(canUndoRegion({ status: 'CONFIRMED', decidedBy: 'SYSTEM' })).toBe(false);
    expect(canUndoRegion({ status: 'PROPOSED', decidedBy: null })).toBe(false);
  });
});

describe('the drawing in a row', () => {
  it('keeps every point inside the box and the distances to scale', () => {
    const members = [member('A'), member('B', { lng: 87.005 }), member('C', { lng: 87.01 })];
    const circles = sketchCircles({ members }, 72, 44);
    for (const c of circles) {
      expect(c.cx - c.r).toBeGreaterThanOrEqual(0);
      expect(c.cx + c.r).toBeLessThanOrEqual(72);
      expect(c.cy - c.r).toBeGreaterThanOrEqual(0);
      expect(c.cy + c.r).toBeLessThanOrEqual(44);
    }
    const [a, b, c] = circles;
    expect(c.cx - b.cx).toBeCloseTo(b.cx - a.cx, 5);
  });

  it('draws nothing without positions', () => {
    expect(sketchCircles({ members: [member('A', { lat: null })] }, 72, 44)).toEqual([]);
    expect(sketchCircles({}, 72, 44)).toEqual([]);
  });
});
