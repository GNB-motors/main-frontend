/**
 * The branch GST form (Settings › Locations › GST, handoff doc §3.7, A11).
 * Pure; tested in locationGstModel.test.js.
 */
import { checkGstin } from './gstin';

/** Form values from GET /api/branches/:id/gst. The password is never read back. */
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

/**
 * The PATCH body: only what changed. A blank password means "leave the saved
 * one", so it is sent only when typed.
 */
export function patchFromForm(form, settings) {
  const initial = formFromSettings(settings);
  const body = {};
  const gstin = String(form.gstin || '')
    .trim()
    .toUpperCase();
  if (gstin !== initial.gstin) body.gstin = gstin;
  const transporterId = String(form.transporterId || '')
    .trim()
    .toUpperCase();
  if (transporterId !== initial.transporterId) body.transporterId = transporterId;
  const ewbUsername = String(form.ewbUsername || '').trim();
  if (ewbUsername !== initial.ewbUsername) body.ewbUsername = ewbUsername;
  if (form.ewbPassword) body.ewbPassword = form.ewbPassword;
  if (Boolean(form.registeredOnGsp) !== initial.registeredOnGsp) {
    body.registeredOnGsp = Boolean(form.registeredOnGsp);
  }
  return body;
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
