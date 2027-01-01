import { describe, expect, it } from 'vitest';
import {
  statusParam,
  validityOf,
  matchStateOf,
  routeText,
  passFlags,
  mergeItems,
  tripIdOf,
  verificationOf,
  isCancelledBill,
  loadOptionLabel,
  loadsToPickFrom,
} from './ewbModel';

const NOW = new Date('2026-11-29T06:00:00Z').getTime();

describe('ewbModel', () => {
  it('maps the status segments to the API filter', () => {
    expect(statusParam('review')).toBe('UNMATCHED,SUGGESTED');
    expect(statusParam('all')).toBeUndefined();
  });

  it('reads validity: cancelled, expired, expiring, fine, unknown', () => {
    expect(validityOf('2026-11-30T06:00:00Z', { status: 'CANCELLED', now: NOW }).text).toBe(
      'Cancelled',
    );
    expect(validityOf('2026-11-28T06:00:00Z', { now: NOW }).tone).toBe('bad');
    expect(validityOf('2026-11-29T12:00:00Z', { expiring: true, now: NOW })).toEqual({
      tone: 'warn',
      text: 'Expires in 6 h',
    });
    expect(validityOf('2026-12-05T06:00:00Z', { now: NOW }).tone).toBe('neutral');
    expect(validityOf(null, { now: NOW }).missing).toBe(true);
  });

  it('knows a cancelled bill by the portal’s short word too', () => {
    for (const status of ['CANCELLED', 'Canceled', 'CNL'])
      expect(isCancelledBill(status)).toBe(true);
    for (const status of ['ACTIVE', 'ACT', '', null]) expect(isCancelledBill(status)).toBe(false);
    expect(validityOf('2026-12-05T06:00:00Z', { status: 'CNL', now: NOW }).text).toBe('Cancelled');
  });

  it('names a load by what is known of it', () => {
    const load = { material: { text: 'Coal' }, loaded: { qty: 20, unit: 'MT' } };
    expect(loadOptionLabel(load, 1)).toBe('Load 2 · Coal · 20 MT');
    expect(loadOptionLabel({}, 0)).toBe('Load 1');
  });

  it('asks which load only for a 409 that lists them', () => {
    const asks = { status: 409, body: { data: { loadIds: ['l1', 'l2'] } } };
    expect(loadsToPickFrom(asks)).toEqual(['l1', 'l2']);
    expect(loadsToPickFrom({ status: 409, body: {} })).toBeNull();
    expect(loadsToPickFrom({ status: 422, body: asks.body })).toBeNull();
    expect(loadsToPickFrom(null)).toBeNull();
  });

  it('warns about expiry only when the server says so, with no cutoff of its own', () => {
    // Six hours left, but the org's window (a server setting) has not flagged it.
    expect(validityOf('2026-11-29T12:00:00Z', { now: NOW }).tone).toBe('neutral');
    // Three days left, and the org warns three days ahead.
    expect(validityOf('2026-12-02T06:00:00Z', { expiring: true, now: NOW })).toEqual({
      tone: 'warn',
      text: 'Expires 2 Dec',
    });
  });

  it('shows an ERP link read-only and keeps one LINKED status (D4)', () => {
    expect(matchStateOf({ matchStatus: 'LINKED', matchedConsignmentId: 'c1' })).toMatchObject({
      text: 'Linked on ERP',
      actionable: false,
      erp: true,
    });
    expect(matchStateOf({ matchStatus: 'LINKED', tripLoadId: 'l1' }).text).toBe('Linked to a load');
    expect(matchStateOf({ matchStatus: 'SUGGESTED' }).actionable).toBe(true);
  });

  it('writes a route only when a place is known', () => {
    expect(routeText({ fromPlace: 'Durgapur', toPlace: null })).toBe('Durgapur → —');
    expect(routeText({})).toBeNull();
  });

  it('tones pass flags', () => {
    expect(passFlags(['REUSED', 'EXPIRING']).map((f) => f.tone)).toEqual(['bad', 'warn']);
    expect(verificationOf({ verification: { status: 'NOT_FOUND' } }).tone).toBe('bad');
    expect(verificationOf({}).text).toBe('Not verified');
  });

  it('merges keyset pages without duplicates and applies patches', () => {
    const rows = mergeItems([{ _id: 'a' }, { _id: 'b' }], [[{ _id: 'b' }, { _id: 'c' }]], {
      a: { matchStatus: 'IGNORED' },
      c: null,
    });
    expect(rows.map((r) => r._id)).toEqual(['a', 'b']);
    expect(rows[0].matchStatus).toBe('IGNORED');
  });

  it('finds the trip id on any row shape', () => {
    expect(tripIdOf({ trip: { autoTripId: 't1' } })).toBe('t1');
    expect(tripIdOf({})).toBeNull();
  });
});
