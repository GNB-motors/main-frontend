import { describe, expect, it } from 'vitest';
import { formFromSettings, formProblems, loginTestWords } from './locationGstModel';

const saved = {
  gstin: '27AAPFU0939F1ZV',
  transporterId: '',
  ewbUsername: 'bd_ewb',
  hasEwbPassword: true,
  registeredOnGsp: false,
};

describe('locationGstModel', () => {
  it('calls a login refused only when the portal was asked', () => {
    expect(loginTestWords({ ok: true })).toEqual({
      refused: false,
      text: 'The portal accepted the login.',
    });
    expect(loginTestWords({ ok: false, kind: 'EWB_AUTH', message: 'Invalid login' })).toEqual({
      refused: true,
      text: 'The portal login did not work: Invalid login',
    });
    for (const kind of ['SWITCHED_OFF', 'NOT_CONFIGURED']) {
      const told = loginTestWords({ ok: false, kind, message: 'Pulls are off.' });
      expect(told).toEqual({ refused: false, text: 'The login was not tested: Pulls are off.' });
    }
    expect(loginTestWords(null)).toEqual({ refused: false, text: null });
  });

  it.each([
    'PROVIDER_DOWN',
    'RATE_LIMIT',
    'APP_AUTH',
    'PRODUCT',
    'PROVIDER_REFUSED',
    'OTHER',
    null,
  ])('leaves customer credentials unconfirmed for %s', (kind) => {
    expect(loginTestWords({ ok: false, kind, message: 'GNB or its provider must retry.' })).toEqual(
      {
        refused: false,
        text: 'The login could not be tested: GNB or its provider must retry.',
      },
    );
  });

  it('never reads a password back: the field starts blank (= keep the saved one)', () => {
    expect(formFromSettings({ ...saved, ewbPassword: 'leaked' }).ewbPassword).toBe('');
    expect(formFromSettings(saved).ewbPassword).toBe('');
  });

  it('flags a malformed GSTIN and transporter id', () => {
    const problems = formProblems({ gstin: '27AAPFU0939F1ZX', transporterId: 'ABC' });
    expect(problems.map((p) => p.field)).toEqual(['gstin', 'transporterId']);
    expect(formProblems({ gstin: '', transporterId: '' })).toEqual([]);
  });
});
