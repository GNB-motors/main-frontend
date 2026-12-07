import { describe, expect, it } from 'vitest';
import { setupState, syncState, nextStep } from './gstStatus';

describe('gstStatus', () => {
  it('names what is missing in the setup', () => {
    const s = setupState({ state: 'CREDS_MISSING', missing: ['ewbUsername', 'ewbPassword'] });
    expect(s.text).toBe('Portal login missing');
    expect(s.missing).toEqual(['e-way bill portal username', 'e-way bill portal password']);
    expect(s.ready).toBe(false);
  });

  it('says a refused login is a refused login', () => {
    expect(syncState({ status: 'AUTH_FAILED' })).toEqual({
      tone: 'bad',
      text: 'Portal login refused',
    });
    expect(syncState(null).text).toBe('Never pulled');
  });

  it('gives a next step only when something is wrong', () => {
    expect(nextStep({ setup: { state: 'READY' }, sync: { status: 'OK' } })).toBeNull();
    expect(nextStep({ setup: { state: 'GSTIN_MISSING', missing: ['gstin'] } })).toMatch(/GSTIN/);
    expect(nextStep({ setup: { state: 'READY' }, sync: { status: 'AUTH_FAILED' } })).toMatch(
      /refused/,
    );
  });
});
