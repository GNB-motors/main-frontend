import { describe, expect, it } from 'vitest';
import telematicsLoadNow from './telematicsLoadNow';

const NOW = new Date('2026-12-17T17:30:00+05:30');
const row = (currentLoad, extra = {}) => ({ hasData: true, currentLoad, ...extra });

describe('telematicsLoadNow', () => {
  it('names the state with a tone, since when, and the place', () => {
    expect(
      telematicsLoadNow(
        row({ state: 'LOADED', since: '2026-12-16T13:37:00.000Z', place: 'DANKUNI SAIDING' }),
        NOW,
      ),
    ).toEqual({
      label: 'Loaded',
      tone: 'info',
      when: 'since 16 Dec, 19:07',
      place: 'from DANKUNI SAIDING',
    });
    expect(
      telematicsLoadNow(
        row({ state: 'EMPTY', since: '2026-12-16T09:44:00.000Z', place: 'IndianOil' }),
        NOW,
      ),
    ).toEqual({
      label: 'Empty',
      tone: 'neutral',
      when: 'since 16 Dec, 15:14',
      place: 'after IndianOil',
    });
    expect(
      telematicsLoadNow(row({ state: 'AT_DROP', since: '2026-12-17T10:00:00.000Z' }), NOW),
    ).toEqual({
      label: 'At drop',
      tone: 'neutral',
      when: 'since 17 Dec, 15:30',
      place: null,
    });
  });

  it('marks a missed drop for a person to check, never as loaded', () => {
    expect(
      telematicsLoadNow(
        row({
          state: 'NO_DROP_FOUND',
          since: '2026-12-07T09:37:00.000Z',
          place: 'JK CEMENT BUXAR',
        }),
        NOW,
      ),
    ).toEqual({
      label: 'Drop not found',
      tone: 'warn',
      when: 'left 7 Dec, 15:07',
      place: 'from JK CEMENT BUXAR',
    });
  });

  it('says when a silent truck last reported, or that it never did', () => {
    expect(
      telematicsLoadNow(
        { hasData: false, lastSeenAt: '2026-10-31T12:26:10.000Z', currentLoad: {} },
        NOW,
      ),
    ).toEqual({ label: 'No tracker data', tone: 'bad', when: 'since 31 Oct', place: null });
    expect(telematicsLoadNow({ hasData: false, lastSeenAt: null }, NOW)).toEqual({
      label: 'No tracker data',
      tone: 'bad',
      when: 'never reported',
      place: null,
    });
  });

  it('is plain "No trip" for a reporting truck without trips', () => {
    expect(telematicsLoadNow(row({ state: 'NO_TRIP' }), NOW)).toEqual({
      label: 'No trip',
      tone: 'neutral',
      when: null,
      place: null,
    });
  });
});
