import { describe, expect, it } from 'vitest';
import { activityLine } from './vehicleCardReadings';
import { distanceSlot, fuelSlot, speedSlot } from './vehicleCardSlots';

const NOW = Date.parse('2026-12-11T10:00:00Z');
const minutesAgo = (minutes) => new Date(NOW - minutes * 60000).toISOString();
const NO_FUEL = { position: 'OK', speed: 'OK', ignition: 'OK', fuel: 'NEVER_SENT' };

/** A truck whose box sends its place and the key, nothing from the engine. */
const truck = (over = {}) => ({
  status: 'moving',
  live: true,
  ago: 2,
  lastFixAt: minutesAgo(2),
  signals: NO_FUEL,
  cardActivity: {
    sinceAt: minutesAgo(11),
    atLeast: false,
    today: { dayStart: minutesAgo(900), distanceKm: 48.04, engineOnMin: 305 },
  },
  ...over,
});

describe('the bottom line of a card', () => {
  it('says how long and how old in one pattern', () => {
    expect(activityLine(truck())).toBe('Moving for 9 min · updated 2 min ago');
  });

  it('keeps the age when the duration is not known', () => {
    expect(activityLine(truck({ cardActivity: null }))).toBe('Moving · updated 2 min ago');
  });

  it('marks a duration whose start nobody saw, and spells out hours', () => {
    const cardActivity = { sinceAt: minutesAgo(346), atLeast: true };
    expect(activityLine(truck({ status: 'stopped', cardActivity }))).toBe(
      'Stopped for at least 5 h 44 min · updated 2 min ago',
    );
  });

  it('knows a state that has just begun from one it has just met', () => {
    const at = (atLeast) => ({ sinceAt: minutesAgo(2), atLeast });
    expect(activityLine(truck({ cardActivity: at(false) }))).toBe(
      'Moving for less than a minute · updated 2 min ago',
    );
    expect(activityLine(truck({ cardActivity: at(true) }))).toBe('Moving · updated 2 min ago');
  });

  it('claims no activity for a truck that is offline', () => {
    expect(activityLine(truck({ live: false, status: 'offline', ago: 600 }))).toBe(
      'Updated 10 hr ago',
    );
    expect(activityLine({ status: 'offline', neverReported: true })).toBe('No update yet');
  });
});

describe('the fuel place of a card', () => {
  it('shows the engine time of a truck whose box sends no fuel', () => {
    expect(fuelSlot(truck(), NOW)).toMatchObject({ kind: 'engine', text: '5 h 5 min' });
  });

  it('shows the fuel as soon as a value arrives, whoever made the box', () => {
    const readings = { fuel: { litres: { value: 120, at: minutesAgo(2) } } };
    expect(fuelSlot(truck({ provider: 'WHEELSEYE', readings }), NOW)).toMatchObject({
      text: '120 L',
    });
  });

  it('gives an old level its time and a dead sensor no number', () => {
    const readings = { fuel: { litres: { value: 80, at: '2026-12-03T06:30:00Z' } } };
    const late = fuelSlot(truck({ readings, signals: { fuel: 'LATE' } }), NOW);
    expect(late).toMatchObject({ text: '80 L', title: 'Last reading 3 Dec, 12:00 pm' });
    const dead = fuelSlot(truck({ readings, signals: { fuel: 'NOT_BELIEVED' } }), NOW);
    expect(dead.text).toBe('Not working');
  });

  it('does not replace the fuel of a box that normally sends it', () => {
    expect(fuelSlot(truck({ signals: { fuel: 'OK' } }), NOW)).toEqual({
      text: 'No data',
      title: 'No fuel reading yet',
      empty: true,
    });
  });

  it('explains the empty place when the engine time is not known either', () => {
    expect(fuelSlot(truck({ cardActivity: null }), NOW).title).toBe(
      'This GPS box does not send fuel',
    );
  });
});

describe('speed and distance of a card', () => {
  it('marks the distance counted from GPS', () => {
    expect(distanceSlot(truck(), NOW)).toMatchObject({ text: '48 km', estimated: true });
  });

  it('never shows an empty place without its reason', () => {
    const offline = truck({ live: false, status: 'offline', cardActivity: null });
    expect(speedSlot(offline).title).toBe('Offline: no speed right now');
    expect(distanceSlot(offline, NOW).title).toBe('Distance not known yet');
    expect(distanceSlot({ ...offline, lastFixAt: minutesAgo(3000) }, NOW).title).toBe(
      'No report from this truck today',
    );
    expect(speedSlot({ neverReported: true, live: false }).title).toBe(
      'This truck has not reported yet',
    );
  });

  it('says when the speed signal does not work, and shows the ground speed when there is one', () => {
    const dead = { live: true, speed: null, signals: { speed: 'NOT_BELIEVED' } };
    expect(speedSlot(dead)).toMatchObject({ text: 'Not working', empty: true });
    expect(speedSlot({ ...dead, cardActivity: { speedKmh: 41 } })).toMatchObject({
      text: '41 km/h',
      estimated: true,
    });
  });
});
