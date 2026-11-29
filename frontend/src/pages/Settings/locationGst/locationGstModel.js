/**
 * The branch GST form (Settings › Locations › GST, handoff doc §3.7, A11).
 * Pure; tested in locationGstModel.test.js.
 */
import { checkGstin } from './gstin';

/**
 * Form values from GET /api/branches/:id/gst. The backend sends the saved
 * portal password (`ewbPassword`) so the owner can see it; an older backend
 * that sends only `hasEwbPassword` leaves the field blank (= keep the saved one).
 */
export function formFromSettings(settings) {
  const s = settings || {};
  return {
    gstin: s.gstin || '',
    transporterId: s.transporterId || '',
    ewbUsername: s.ewbUsername || '',
    ewbPassword: s.ewbPassword || '',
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
