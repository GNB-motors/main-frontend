import { describe, expect, it } from 'vitest';
import telematicsFuelNote from './telematicsFuelNote';

describe('telematicsFuelNote', () => {
  it('says nothing for a fully reported truck or one that sent nothing', () => {
    expect(
      telematicsFuelNote({ hasData: true, fuelL: 120, fuelPending: false, fuelMissingDays: 0 }),
    ).toBeNull();
    expect(telematicsFuelNote({ hasData: false, fuelL: null })).toBeNull();
  });

  it("says today's fuel is not in yet, with or without earlier days", () => {
    expect(telematicsFuelNote({ hasData: true, fuelL: null, fuelPending: true })).toBe(
      'fuel not in yet',
    );
    expect(telematicsFuelNote({ hasData: true, fuelL: 90, fuelPending: true })).toBe(
      "today's fuel not in yet",
    );
  });

  it('counts the days the truck drove without fuel', () => {
    expect(telematicsFuelNote({ hasData: true, fuelL: 90, fuelMissingDays: 1 })).toBe(
      '1 day without fuel',
    );
    expect(telematicsFuelNote({ hasData: true, fuelL: 90, fuelMissingDays: 3 })).toBe(
      '3 days without fuel',
    );
  });

  it('says a truck has no fuel report when the engine report has no rows for it', () => {
    expect(telematicsFuelNote({ hasData: true, fuelL: null })).toBe('no fuel report');
  });

  it('waits for nothing when the box never sends engine data', () => {
    const signals = { position: 'OK', speed: 'OK', fuel: 'NEVER_SENT', odometer: 'NEVER_SENT' };
    expect(telematicsFuelNote({ hasData: true, fuelL: null, fuelPending: true, signals })).toBe(
      'not sent by this box',
    );
  });

  it('says a partial day report is left out', () => {
    expect(
      telematicsFuelNote({ hasData: true, fuelL: 90, fuelMissingDays: 2, fuelPartialDays: 1 }),
    ).toBe('2 days without a full report');
  });
});
