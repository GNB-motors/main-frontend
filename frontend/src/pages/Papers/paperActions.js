/**
 * What a person can do about a paper, and what each step needs first. Pure;
 * tested in paperActions.test.js.
 *
 * Three steps are never one click, because the server writes a record that a
 * bare click cannot fill: a rejection needs its reason, an extended pass needs
 * the new end time, and a POD needs the time it came in. (The server calls that
 * last one "Ask the driver for the POD", but the call records a POD as received;
 * it asks nobody.)
 */
import { istWallClockToISO, formatInIST } from '../../utils/dateUtils';

const FORM_OF = Object.freeze({
  REJECT_EWB: 'reject',
  MARK_EXTENDED: 'extended',
  ASK_POD: 'pod',
});

const LABEL_KEYS = Object.freeze({
  OPEN_EKHANIJ: 'actOpenPortal',
  MARK_EXTENDED: 'actMarkExtended',
  EXTEND_EWB: 'actExtend',
  ACCEPT_EWB: 'actAccept',
  REJECT_EWB: 'actReject',
  ASK_POD: 'actPod',
});

const DONE_KEYS = Object.freeze({
  MARK_EXTENDED: 'doneExtended',
  EXTEND_EWB: 'doneExtend',
  ACCEPT_EWB: 'doneAccept',
  REJECT_EWB: 'doneReject',
  ASK_POD: 'donePod',
});

export const formOf = (action) => FORM_OF[action?.code] || null;

export const actionText = (action, t) =>
  LABEL_KEYS[action?.code] ? t(LABEL_KEYS[action.code]) : action?.label || '';

/** The steps a paper still offers. A closed paper offers none. */
export const openActions = (paper, state) =>
  state === 'CLOSED' || state === 'WINDOW_CLOSED' ? [] : paper.actions || [];

const wallClock = (ms) => formatInIST(ms, 'YYYY-MM-DD[T]HH:mm');

/** The first values of a form. A new end time is for the person to type, never guessed. */
export function formDefaults(form, now = Date.now()) {
  if (form === 'reject') return { reason: '' };
  if (form === 'extended') return { newEnd: '' };
  return { receivedAt: wallClock(now), qty: '', unit: 'MT' };
}

/** The copy key of the first thing wrong with the form, or null. */
export function formProblem(form, values, paper) {
  if (form === 'reject') return values.reason.trim() ? null : 'errReason';
  if (form === 'extended') {
    const end = istWallClockToISO(values.newEnd);
    if (!end) return 'errNewEnd';
    const current = paper?.deadlineAt ? new Date(paper.deadlineAt).getTime() : null;
    return current && new Date(end).getTime() <= current ? 'errNewEndEarly' : null;
  }
  if (!istWallClockToISO(values.receivedAt)) return 'errReceivedAt';
  const qty = values.qty.trim();
  return qty && !(Number(qty) >= 0) ? 'errQty' : null;
}

/** The request body of a form, as the contract of its call names it. */
export function formBody(form, values) {
  if (form === 'reject') return { reason: values.reason.trim() };
  if (form === 'extended') return { newValidUpto: istWallClockToISO(values.newEnd) };
  const qty = values.qty.trim();
  return {
    receivedAt: istWallClockToISO(values.receivedAt),
    // No quantity leaves the field out: the server reads a missing one as unknown.
    ...(qty ? { deliveredQty: Number(qty), unit: values.unit } : {}),
  };
}

/**
 * What the call answered. The portal can refuse with a 200 (FAILED,
 * WINDOW_CLOSED, NOT_TRANSPORTER…), so only these statuses — or none, from a
 * call that carries no verdict — are a success.
 */
export function actionOutcome(action, result, t) {
  const status = result?.status;
  const ok = !status || status === 'OK' || status === 'ACCEPTED';
  if (ok) return { ok, text: t(DONE_KEYS[action?.code] || 'doneAny') };
  return { ok, text: result.message || t('actionFail') };
}
