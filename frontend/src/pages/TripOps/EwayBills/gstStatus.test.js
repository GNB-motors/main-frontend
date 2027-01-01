import { describe, expect, it } from 'vitest';
import { setupState, syncState, nextStep, pullsSwitchedOff } from './gstStatus';

describe('gstStatus', () => {
  it('names what is missing in the setup', () => {
    const s = setupState({ state: 'CREDS_MISSING', missing: ['EWB_USERNAME', 'EWB_PASSWORD'] });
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
    expect(nextStep({ setup: { state: 'GSTIN_MISSING', missing: ['GSTIN'] } })).toMatch(/GSTIN/);
    expect(
      nextStep({ setup: { state: 'NOT_REGISTERED_ON_GSP', missing: ['REGISTERED_ON_GSP'] } }),
    ).toBe('Add the GSP registration in Settings › Locations.');
    expect(nextStep({ setup: { state: 'READY' }, sync: { status: 'AUTH_FAILED' } })).toMatch(
      /refused/,
    );
  });

  it('says pulls are off only when the server says so', () => {
    expect(pullsSwitchedOff({ integrationOn: false })).toBe(true);
    expect(pullsSwitchedOff({ integrationOn: true })).toBe(false);
    expect(pullsSwitchedOff({})).toBe(false);
  });
});
