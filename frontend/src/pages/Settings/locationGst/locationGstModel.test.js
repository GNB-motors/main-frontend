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
  it('shows the saved password the backend sends, and stays blank without it', () => {
    expect(formFromSettings({ ...saved, ewbPassword: 'portal-pw' }).ewbPassword).toBe('portal-pw');
    expect(formFromSettings(saved).ewbPassword).toBe('');
  });

  it('flags a malformed GSTIN and transporter id', () => {
    const problems = formProblems({ gstin: '27AAPFU0939F1ZX', transporterId: 'ABC' });
    expect(problems.map((p) => p.field)).toEqual(['gstin', 'transporterId']);
    expect(formProblems({ gstin: '', transporterId: '' })).toEqual([]);
  });
});
