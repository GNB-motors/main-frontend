import { describe, expect, it } from 'vitest';
import buildTrip from './buildTrip';
import sampleAt from './sampleAt';
import tripStats from './tripStats';
import { isNoMovement, movementNote } from './replayMovement';

const fix = (time, latitude, longitude, speed = 0, gapType = null) => ({
  eventDateTime: `2026-12-25T${time}:00+05:30`,
  latitude,
  longitude,
  speed,
  gapType,
});

/** A parked truck: every fix lands a few metres from the last, 24 times. */
const parkedPoints = Array.from({ length: 24 }, (_, i) =>
  fix(`${String(i).padStart(2, '0')}:30`, 23.50978, 87.51024 + (i % 2 ? 0.00009 : 0)),
);

describe('a parked truck', () => {
  const trip = buildTrip(parkedPoints, [], []);

  it('is parked even though its GPS jitter adds up to more than 50 m', () => {
    expect(trip.km).toBeGreaterThan(0.05);
    expect(isNoMovement(trip)).toBe(true);
  });

  it('says where, from when to when, and on how many fixes', () => {
    expect(movementNote(trip, 'RIVERSIDE PLANT')).toBe(
      'Parked at RIVERSIDE PLANT from 25 Dec, 12:30 am to 25 Dec, 11:30 pm: 24 fixes, all within 10 m.',
    );
    expect(movementNote(trip, null)).toMatch(/^Parked from 25 Dec, 12:30 am/);
  });
});

describe('a truck that did move', () => {
  it('is not parked when it drove, though it came back to where it began', () => {
    const trip = buildTrip(
      [fix('08:00', 25.5, 84.3), fix('09:00', 25.7, 84.3, 40), fix('10:00', 25.5, 84.3)],
      [],
      [],
    );
    expect(isNoMovement(trip)).toBe(false);
    expect(movementNote(trip)).toBeNull();
  });

  it('is not parked when it turned up far away after a silence, at speed 0', () => {
    const trip = buildTrip(
      [fix('08:00', 25.5, 84.3), fix('18:00', 24.4, 84.9, 0, 'moving')],
      [],
      [],
    );
    expect(isNoMovement(trip)).toBe(false);
  });
});

describe('one fix in the range', () => {
  const trip = buildTrip([fix('19:36', 25.5, 84.3, 0)], [], []);

  it('is shown as one position, not as "no fixes"', () => {
    expect(trip.fixes).toHaveLength(1);
    expect(trip.events).toHaveLength(1);
    expect(movementNote(trip)).toBe(
      'Only one position in this range, on 25 Dec, 7:36 pm. One position cannot show a route.',
    );
  });

  it('does not claim the truck was parked, and leaves what it cannot know unknown', () => {
    expect(isNoMovement(trip)).toBe(false);
    const values = Object.fromEntries(tripStats(trip).map(([, label, value]) => [label, value]));
    expect(values['Straight-line distance']).toBe('—');
    expect(values['Time span']).toBe('—');
  });

  it('can be sampled at any point of the scrubber', () => {
    [0, 0.5, 1].forEach((t) => {
      expect(sampleAt(trip, t)).toMatchObject({ ll: [25.5, 84.3], speed: 0, km: null });
    });
  });
});

it('has no trip when there is no fix at all', () => {
  expect(buildTrip([], [], [])).toBeNull();
});

it('does not treat unknown distance values as parked', () => {
  const baseTrip = { fixes: parkedPoints, peak: 0 };
  expect(isNoMovement({ ...baseTrip, km: null })).toBe(false);
  expect(isNoMovement({ ...baseTrip, km: undefined })).toBe(false);
  expect(isNoMovement({ ...baseTrip, km: '' })).toBe(false);
  expect(isNoMovement({ ...baseTrip, km: Number.NaN })).toBe(false);
});

it('leaves the peak unknown when no fix carried a speed', () => {
  const trip = buildTrip([fix('08:00', 25.5, 84.3, null), fix('09:00', 25.9, 84.3, null)], [], []);
  expect(trip.peak).toBeNull();
  expect(trip.avg).toBeNull();
});
