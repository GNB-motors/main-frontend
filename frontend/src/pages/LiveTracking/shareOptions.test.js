import { describe, it, expect } from 'vitest';
import {
  newShareDialog,
  shareOptionsOf,
  sharedText,
  trailWindowProblem,
  windowText,
} from './shareOptions.js';

const NOW = new Date('2026-10-08T09:00:00Z'); // 2:30 pm IST

describe('shareOptions', () => {
  it('starts with live, 6 hours of trail and 7 days, and yesterday ready for a past trail', () => {
    expect(newShareDialog('WB01ZZ0001', NOW)).toMatchObject({
      plate: 'WB01ZZ0001',
      show: 'BOTH_6',
      ttlDays: 7,
      from: '2026-10-07T00:00',
      to: '2026-10-07T23:59',
    });
  });

  it('sends the choice as the options of the API', () => {
    expect(shareOptionsOf({ show: 'LIVE' })).toEqual({ mode: 'LIVE' });
    expect(shareOptionsOf({ show: 'BOTH_6' })).toEqual({ mode: 'BOTH', trailHours: 6 });
    expect(shareOptionsOf({ show: 'BOTH_24' })).toEqual({ mode: 'BOTH', trailHours: 24 });
    expect(
      shareOptionsOf({ show: 'TRAIL', from: '2026-10-07T06:00', to: '2026-10-07T18:00' }),
    ).toEqual({ mode: 'TRAIL', from: '2026-10-07T00:30:00.000Z', to: '2026-10-07T12:30:00.000Z' });
  });

  it('accepts a past window and names what is wrong with any other', () => {
    const check = (from, to) => trailWindowProblem({ from, to }, NOW);
    expect(check('2026-10-07T00:00', '2026-10-07T23:59')).toBeNull();
    expect(check('', '2026-10-07T23:59')).toMatch(/start and an end/);
    expect(check('2026-10-07T10:00', '2026-10-07T09:00')).toMatch(/before the end/);
    expect(check('2026-10-06T00:00', '2026-10-07T23:59')).toMatch(/at most 24 hours/);
    expect(check('2026-10-08T10:00', '2026-10-08T14:20')).toMatch(/at least 15 minutes ago/);
  });

  it('describes links with and without a mode', () => {
    expect(sharedText({ trailHours: 24 })).toBe('Live location and last 24 hours');
    expect(sharedText({ mode: 'LIVE', trailHours: 0 })).toBe('Live location only');
    expect(sharedText(null)).toBe('Live location only');
    expect(
      sharedText({ mode: 'TRAIL', from: '2026-10-07T00:30:00Z', to: '2026-10-07T12:30:00Z' }),
    ).toBe('Trail only, 7 Oct, 6:00 am to 6:00 pm');
    expect(windowText('2026-10-07T12:30:00Z', '2026-10-07T20:30:00Z')).toBe(
      '7 Oct, 6:00 pm to 8 Oct, 2:00 am',
    );
  });
});
