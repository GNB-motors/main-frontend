import { describe, expect, it } from 'vitest';
import { initialPassForm, passFormErrors, toPassPayload, passKindText } from './passForm';

describe('passForm', () => {
  it('starts with the trip’s truck and an eTP', () => {
    expect(initialPassForm({ tripReg: 'WB11F4262' })).toMatchObject({
      kind: 'ETP',
      vehicleReg: 'WB11F4262',
    });
  });

  it('sends empty fields as null and times as IST instants', () => {
    const body = toPassPayload({
      ...initialPassForm(),
      passNumber: ' ab12 ',
      validUpto: '2026-11-30T18:00',
    });
    expect(body.passNumber).toBe('ab12');
    expect(body.holder).toBeNull();
    expect(body.validUpto).toBe('2026-11-30T12:30:00.000Z');
    expect(body.qty).toEqual({ net: null, unit: 'MT' });
  });

  it('refuses a net quantity that is not a number', () => {
    expect(passFormErrors({ ...initialPassForm(), net: 'x' }).net).toBeTruthy();
    expect(passKindText('ISTP')).toBe('Bihar inter-state pass');
  });
});
