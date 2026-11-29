import { describe, expect, it } from 'vitest';
import { formFromSettings, patchFromForm, formProblems } from './locationGstModel';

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

  it('does not resend the password the backend sent unless it was changed', () => {
    const withPw = { ...saved, ewbPassword: 'portal-pw' };
    const form = formFromSettings(withPw);
    expect(patchFromForm(form, withPw)).toEqual({});
    expect(patchFromForm({ ...form, ewbPassword: 'new-pw' }, withPw)).toEqual({
      ewbPassword: 'new-pw',
    });
    expect(patchFromForm({ ...form, ewbPassword: '' }, withPw)).toEqual({});
  });

  it('sends only what changed, and the password only when typed', () => {
    const form = { ...formFromSettings(saved), registeredOnGsp: true };
    expect(patchFromForm(form, saved)).toEqual({ registeredOnGsp: true });
    expect(patchFromForm({ ...form, ewbPassword: 'secret1' }, saved)).toEqual({
      registeredOnGsp: true,
      ewbPassword: 'secret1',
    });
    expect(patchFromForm({ ...form, gstin: '27aapfu0939f1zv' }, saved)).toEqual({
      registeredOnGsp: true,
    });
  });

  it('flags a malformed GSTIN and transporter id', () => {
    const problems = formProblems({ gstin: '27AAPFU0939F1ZX', transporterId: 'ABC' });
    expect(problems.map((p) => p.field)).toEqual(['gstin', 'transporterId']);
    expect(formProblems({ gstin: '', transporterId: '' })).toEqual([]);
  });
});
