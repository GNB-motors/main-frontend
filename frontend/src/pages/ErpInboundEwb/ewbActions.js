/**
 * The GST side of an inbound e-way bill, in words. Pure; tested in
 * ewbActions.test.js.
 *
 * The rules of this file:
 *  - a bill that is ours to answer says so (role chips);
 *  - the 72-hour reject window is a countdown, never a guess;
 *  - rejecting is never a one-click act — it needs a reason first.
 */

/** What role we have on a bill, in the owner's words. */
export const ROLE_LABELS = Object.freeze({
  FROM_GSTIN: 'From us',
  TO_GSTIN: 'To us',
  TRANSPORTER: 'We carry it',
  CONSIGNOR: 'Consignor',
  RECIPIENT: 'Recipient',
});

/** The chips under a bill that say which side of it we are on. */
export function roleChips(row) {
  const roles = Array.isArray(row?.roles) ? row.roles : [];
  return roles
    .map((role) => ({
      key: role,
      label: ROLE_LABELS[role] || String(role).replace(/_/g, ' ').toLowerCase(),
    }))
    .filter((chip) => chip.label);
}

/** "closes in 5 h 20 m" — the reject window, as time left. */
export function rejectCountdownText(rejectBy, now = Date.now()) {
  if (!rejectBy) return '';
  const at = new Date(rejectBy).getTime();
  if (Number.isNaN(at)) return '';
  const left = at - now;
  if (left <= 0) return 'the window is closed';
  const minutes = Math.floor(left / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days > 0) return `closes in ${days} d ${hours} h`;
  if (hours > 0) return `closes in ${hours} h ${rest} m`;
  return `closes in ${rest} min`;
}

/** The 72-hour window is open only before the deadline. */
export function isRejectWindowOpen(row, now = Date.now()) {
  const rejectBy = row?.rejectBy;
  if (!rejectBy) return false;
  const at = new Date(rejectBy).getTime();
  if (Number.isNaN(at)) return false;
  if (row?.reject === false) return false;
  if (row?.reject && typeof row.reject === 'object' && row.reject.allowed === false) return false;
  return at > now;
}

/** The bill can be rejected only while the window is open. */
export function canReject(row, now = Date.now()) {
  return isRejectWindowOpen(row, now);
}

/** The bill can be extended only when the backend says it can. */
export function canExtend(row) {
  const extend = row?.extend;
  if (extend === true) return true;
  if (extend && typeof extend === 'object') return extend.allowed !== false;
  return false;
}

/** Who the bill runs between, in one line. */
export function partiesText(row) {
  const from = row?.fromGstin || '';
  const to = row?.toGstin || '';
  if (from && to) return `${from} → ${to}`;
  if (from) return `From ${from}`;
  if (to) return `To ${to}`;
  return '';
}

/** The transporter id on the bill — ours when we carry it. */
export function transporterText(row) {
  const id = row?.transporterId || '';
  if (!id) return '';
  return `Transporter ${id}`;
}

/** The line under the bill that says where it came from. */
export function pulledText(row) {
  const pulledAs = row?.pulledAs || '';
  if (!pulledAs) return '';
  return `Pulled as ${pulledAs}`;
}
