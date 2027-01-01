/**
 * The branch GST form (Settings › Locations › GST, handoff doc §3.7, A11).
 * Pure; tested in locationGstModel.test.js.
 */
import { checkGstin } from './gstin';

/**
 * Form values from GET /api/branches/:id/gst. The portal password is
 * write-only: the server never sends it back (only `hasEwbPassword`), so the
 * field always starts blank, and blank means "keep the saved one".
 */
export function formFromSettings(settings) {
  const s = settings || {};
  return {
    gstin: s.gstin || '',
    transporterId: s.transporterId || '',
    ewbUsername: s.ewbUsername || '',
    ewbPassword: '',
    registeredOnGsp: Boolean(s.registeredOnGsp),
  };
}

/** Problems that would make the server refuse the save; empty when it can go. */
export function formProblems(form) {
  const problems = [];
  const gst = checkGstin(form.gstin);
  if (!gst.valid) problems.push({ field: 'gstin', message: gst.reason });
  const tid = String(form.transporterId || '').trim();
  if (tid && tid.length !== 15) {
    problems.push({ field: 'transporterId', message: 'A transporter id has 15 characters' });
  }
  return problems;
}

/** Answers of the login test that mean the portal was never asked. */
const NOT_ASKED = ['SWITCHED_OFF', 'NOT_CONFIGURED'];

/**
 * What to say about a login test. Only EWB_AUTH confirms that the customer's
 * credentials were refused; provider and GNB failures leave them untested.
 */
export function loginTestWords(result) {
  if (!result) return { refused: false, text: null };
  if (result.ok) return { refused: false, text: 'The portal accepted the login.' };
  if (NOT_ASKED.includes(result.kind)) {
    return { refused: false, text: `The login was not tested: ${result.message}` };
  }
  if (result.kind === 'EWB_AUTH') {
    return { refused: true, text: `The portal login did not work: ${result.message}` };
  }
  return {
    refused: false,
    text: `The login could not be tested: ${result.message || 'Try again later.'}`,
  };
}
