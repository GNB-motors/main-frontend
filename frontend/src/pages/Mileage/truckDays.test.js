import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayNotes, dayReason, sendsDiesel } from './truckDays';

// The labels leave the year out only for this year, so the clock is held in 2026.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T12:00:00Z') }));
afterEach(() => vi.useRealTimers());

describe('dayReason', () => {
  it('gives every empty day a reason in plain words', () => {
    for (const reason of [
      'TODAY',
      'NOT_CONNECTED',
      'PARKED',
      'LOGIN_EXPIRED',
      'PLAN_EXPIRED',
      'STOPPED_TOGETHER',
      'DEVICE_SILENT',
    ]) {
      const text = dayReason({ hasData: false, reason });
      expect(text).toBeTruthy();
      expect(text).not.toMatch(/_|undefined|No data/);
    }
    expect(dayReason({ hasData: false, reason: 'STOPPED_TOGETHER', otherTrucks: 8 })).toBe(
      'Stopped on the same day as 8 other trucks. Check the login or the plan.',
    );
  });

  it('says nothing for a day with data, and "No data" for a reason it does not know', () => {
    expect(dayReason({ hasData: true, reason: null })).toBeNull();
    expect(dayReason({ hasData: false, reason: 'NEW_REASON' })).toBe('No data');
  });
});

describe('dayNotes', () => {
  const day = { hasData: true, silentKm: 633, silentFrom: '2026-12-09T10:50:00Z' };

  it('puts the km of a silence on the day the truck came back', () => {
    expect(dayNotes({ ...day, silentSource: 'ODOMETER' }, '2026-12-01T00:00:00Z')).toEqual([
      '+633 km since 9 Dec, 16:20, while it sent nothing',
    ]);
    expect(dayNotes({ ...day, silentSource: 'GPS' })[0]).toMatch(/^\+at least 633 km/);
  });

  it('says when a silence began before the dates and is not in the total', () => {
    expect(dayNotes(day, '2026-12-10T00:00:00Z')[0]).toMatch(/not in the total/);
  });

  it('says why diesel of a day is left out', () => {
    expect(dayNotes({ fuelState: 'PARTIAL' })[0]).toMatch(/only part of the day/);
    expect(dayNotes({ fuelState: 'OK', odometerFrozen: true })).toEqual([
      'Odometer not working, GPS km shown',
    ]);
  });
});

it('sendsDiesel is false for a truck whose box never sends it', () => {
  expect(sendsDiesel([{ fuelL: null, fuelState: null }])).toBe(false);
  expect(sendsDiesel([{ fuelL: null, fuelState: 'MISSING' }])).toBe(true);
  expect(sendsDiesel(null)).toBe(false);
});
