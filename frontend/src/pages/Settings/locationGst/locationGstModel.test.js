import { describe, expect, it } from 'vitest';
import { formFromSettings, formProblems } from './locationGstModel';

const saved = {
  gstin: '27AAPFU0939F1ZV',
  transporterId: '',
  ewbUsername: 'bd_ewb',
  hasEwbPassword: true,
  registeredOnGsp: false,
};

describe('locationGstModel', () => {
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
