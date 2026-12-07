import { describe, expect, it } from 'vitest';
import {
  attentionCount,
  editableRow,
  expiryState,
  portalLabel,
  registrationsPayload,
} from './complianceModel';

const NOW = new Date('2026-11-29T06:00:00Z').getTime();

describe('complianceModel', () => {
  it('tones expired and soon-to-expire registrations', () => {
    expect(expiryState('2026-11-20T00:00:00Z', { now: NOW })).toEqual({
      tone: 'bad',
      text: 'Expired 9 days ago',
    });
    expect(expiryState('2026-12-09T06:00:00Z', { expiring: true, now: NOW })).toEqual({
      tone: 'warn',
      text: 'Expires in 10 days',
    });
    expect(expiryState('2027-06-01T00:00:00Z', { now: NOW }).tone).toBe('ok');
    expect(expiryState(null, { now: NOW })).toEqual({
      tone: 'neutral',
      text: 'No expiry on record',
    });
  });

  it('calls a registration expiring only when the server says so', () => {
    // Ten days left, but the org's renewal window has not flagged it.
    expect(expiryState('2026-12-09T06:00:00Z', { now: NOW })).toEqual({
      tone: 'ok',
      text: 'Valid',
    });
  });

  it('counts the registrations that need attention', () => {
    expect(
      attentionCount(
        [
          { validUpto: '2026-11-20T00:00:00Z' },
          { validUpto: '2026-12-09T06:00:00Z', expiring: true },
          { validUpto: '2026-12-10T06:00:00Z' },
          { validUpto: null },
        ],
        NOW,
      ),
    ).toBe(2);
  });

  it('round-trips a row into the PUT payload with IST dates', () => {
    const row = editableRow({
      _id: 'r1',
      portal: 'BIHAR_VLTD',
      state: 'br',
      registrationNumber: ' V-1 ',
    });
    expect(row.key).toBe('r1');
    const [payload] = registrationsPayload([{ ...row, validUpto: '2026-12-31' }]);
    expect(payload).toEqual({
      _id: 'r1',
      portal: 'BIHAR_VLTD',
      state: 'BR',
      registrationNumber: 'V-1',
      validFrom: null,
      validUpto: '2026-12-31T18:29:59.000Z',
      note: null,
    });
    expect(editableRow().key).toMatch(/^new-/);
  });

  it('names portals in plain words', () => {
    expect(portalLabel('I3MS_TRUCK')).toBe('Odisha i3MS truck registration');
    expect(portalLabel('NOPE')).toBe('Portal not named');
  });
});
