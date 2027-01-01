import { describe, expect, it } from 'vitest';
import { ewbState, passFlags, gateTimeline, authorisationWarning } from './paperModel';

const now = Date.parse('2026-11-29T12:00:00Z');

describe('ewbState', () => {
  it('flags an expired bill only while the load is not delivered', () => {
    const ewb = { validUpto: '2026-11-29T00:00:00Z' };
    expect(ewbState(ewb, { now }).expired).toBe(true);
    expect(ewbState(ewb, { now, delivered: true }).expired).toBe(false);
  });

  it('compares plates without spaces', () => {
    expect(
      ewbState({ vehicleOnEwb: 'WB 11 F 4262' }, { tripReg: 'WB11F4262', now }).vehicleMismatch,
    ).toBe(false);
    expect(
      ewbState({ vehicleOnEwb: 'WB11A1' }, { tripReg: 'WB11F4262', now }).vehicleMismatch,
    ).toBe(true);
  });

  it('asks for Part-B when the bill names another truck or none, never on a cancelled bill', () => {
    const at = { tripReg: 'WB11F4262', now };
    expect(ewbState({ vehicleOnEwb: 'WB11A1' }, at).needsPartB).toBe(true);
    expect(ewbState({ vehicleOnEwb: null }, at).needsPartB).toBe(true);
    expect(ewbState({ vehicleOnEwb: 'WB11F4262' }, at).needsPartB).toBe(false);
    expect(ewbState({ vehicleOnEwb: 'WB11A1', status: 'CNL' }, at).needsPartB).toBe(false);
  });

  it('reads both words the portal uses for a cancelled bill', () => {
    expect(ewbState({ status: 'CNL' }, { now }).cancelled).toBe(true);
    expect(ewbState({ status: 'CANCELLED' }, { now }).cancelled).toBe(true);
    expect(ewbState({ status: 'ACTIVE' }, { now }).cancelled).toBe(false);
  });

  it('says honestly when extend is not available', () => {
    expect(ewbState({ extend: { status: 'NOT_AVAILABLE' } }, { now }).extendNotAvailable).toBe(
      true,
    );
  });
});

describe('passFlags', () => {
  it('lists truck mismatch, expiry and verification', () => {
    const flags = passFlags(
      {
        vehicleReg: 'JH01X1',
        validUpto: '2026-11-01T00:00:00Z',
        verification: { status: 'VERIFIED' },
      },
      { tripReg: 'WB11F4262', now },
    );
    expect(flags.map((f) => f.text)).toEqual([
      'Different truck on the pass',
      'Expired',
      'Verified',
    ]);
  });

  it('reads an unverified pass as not verified', () => {
    expect(passFlags({}, { now }).map((f) => f.text)).toEqual(['Not verified']);
  });
});

describe('gateTimeline', () => {
  it('orders events by time and names them', () => {
    const rows = gateTimeline([
      { _id: 'b', stage: 'GATE_OUT', at: '2026-11-02T12:00:00Z' },
      { _id: 'a', stage: 'REPORTED', at: '2026-11-02T08:00:00Z' },
      { _id: 'c', stage: 'REJECTED', at: null },
    ]);
    expect(rows.map((r) => r.label)).toEqual(['Gate-in', 'Gate-out']);
  });
});

describe('authorisationWarning', () => {
  it('warns when it ends before arrival', () => {
    expect(
      authorisationWarning(
        { validUpto: '2026-11-30T00:00:00Z' },
        { now, arriveBy: '2026-12-01T00:00:00Z' },
      ),
    ).toBe('Ends before arrival');
    expect(authorisationWarning({ validUpto: '2026-11-01T00:00:00Z' }, { now })).toBe('Expired');
    expect(authorisationWarning({}, { now })).toBeNull();
  });
});
