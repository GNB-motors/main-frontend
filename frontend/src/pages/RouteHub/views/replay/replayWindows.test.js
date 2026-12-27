import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shownDates, windowForRange } from './replayWindows';
import { dkey, fmtDT, fmtT } from '../../routeHubFormat';

/** The owner's day is the IST day, wherever the browser thinks it is. */
describe('replay days are IST days', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 1:00 am IST on 26 Dec is still 25 Dec in UTC.
    vi.setSystemTime(new Date('2026-12-25T19:30:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('today, yesterday and the last 7 days', () => {
    expect(windowForRange('today').from.toISOString()).toBe('2026-12-25T18:30:00.000Z');
    expect(windowForRange('yesterday').from.toISOString()).toBe('2026-12-24T18:30:00.000Z');
    expect(windowForRange('yesterday').to.toISOString()).toBe('2026-12-25T18:29:59.999Z');
    expect(windowForRange('7d').from.toISOString()).toBe('2026-12-19T18:30:00.000Z');
  });

  it('chosen dates', () => {
    const { from, to } = windowForRange('custom', '2026-12-24', '2026-12-25');
    expect(from.toISOString()).toBe('2026-12-23T18:30:00.000Z');
    expect(to.toISOString()).toBe('2026-12-25T18:29:59.999Z');
  });

  it('chosen hours', () => {
    const { from, to } = windowForRange('custom', '2026-12-24T11:00', '2026-12-24T13:00');
    expect(from.toISOString()).toBe('2026-12-24T05:30:00.000Z');
    expect(to.toISOString()).toBe('2026-12-24T07:30:00.000Z');
    expect(shownDates({ from, to }, true)).toEqual({
      from: '2026-12-24T11:00',
      to: '2026-12-24T13:00',
    });
    expect(shownDates({ from, to }, false)).toEqual({ from: '2026-12-24', to: '2026-12-24' });
  });

  it('the words around them', () => {
    const at = new Date('2026-12-25T19:30:00Z');
    expect(dkey(at)).toBe('2026-12-26');
    expect(fmtT(at)).toBe('01:00 AM');
    expect(fmtDT(at)).toBe('26 Dec 2026, 01:00 AM');
  });
});
