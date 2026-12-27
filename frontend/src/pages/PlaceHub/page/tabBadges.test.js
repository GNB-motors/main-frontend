import { describe, expect, it } from 'vitest';
import tabBadges from './tabBadges.js';

const input = {
  loaded: { places: true, idling: true, fuel: true, idleHistory: true },
  errors: {},
  totals: { places: 1, toReview: 57 },
  liveTotals: { count: 0 },
  spots: 42,
  fuel: { active: 3 },
  stopHours: 6,
};

describe('the numbers on the Place Hub tabs', () => {
  it('says that idling counts right now, and how many spots the list has', () => {
    const { idling } = tabBadges(input);
    expect(idling.text).toBe('0 now');
    expect(idling.title).toBe('0 trucks are idling right now. The last 7 days have 42 idle spots.');
    const early = tabBadges({ ...input, loaded: { ...input.loaded, idleHistory: false } });
    expect(early.idling.title).toMatch(/7 days are in the list/);
  });

  it('counts the confirmed places the list shows and mentions the waiting ones', () => {
    expect(tabBadges(input).places).toEqual({
      text: '1',
      title: '1 confirmed place, 57 more to review',
    });
  });

  it('shows no number while loading or after a failed read, never a 0', () => {
    expect(tabBadges({ ...input, loaded: {}, stopHours: null })).toEqual({
      places: null,
      idling: null,
      fuel: null,
      stops: null,
    });
    const errors = { 'live idling': 'offline', 'fuel hotspots': 'offline', warehouses: 'offline' };
    expect(tabBadges({ ...input, errors })).toMatchObject({
      places: null,
      idling: null,
      fuel: null,
    });
  });
});
