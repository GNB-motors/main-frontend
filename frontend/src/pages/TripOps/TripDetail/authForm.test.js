import { describe, expect, it } from 'vitest';
import { authRows, newAuthRow, authRowErrors, toAuthPayload } from './authForm';

describe('authForm', () => {
  it('round-trips an authorisation and keeps its id', () => {
    const rows = authRows([{ _id: 'a1', kind: 'GATE_PASS', number: 'GP-9', qtyAllotted: 30 }]);
    expect(toAuthPayload(rows)).toEqual([
      {
        _id: 'a1',
        kind: 'GATE_PASS',
        number: 'GP-9',
        issuedBy: null,
        validFrom: null,
        validUpto: null,
        qtyAllotted: 30,
        status: 'ACTIVE',
      },
    ]);
  });

  it('gives new rows their own keys and flags a bad quantity', () => {
    const a = newAuthRow();
    const b = newAuthRow();
    expect(a.key).not.toBe(b.key);
    expect(authRowErrors([{ ...a, qtyAllotted: 'x' }])).toEqual([a.key]);
  });
});
