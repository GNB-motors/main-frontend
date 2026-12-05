/**
 * A truck's state mining-portal registrations (plan P3b item 5, handoff D7).
 * Pure; tested in complianceModel.test.js.
 */

/** The portals a truck may need, in the backend's vocabulary, with plain names. */
export const COMPLIANCE_PORTALS = [
  { id: 'I3MS_TRUCK', label: 'Odisha i3MS truck registration', state: 'OD' },
  { id: 'JIMMS', label: 'Jharkhand JIMMS', state: 'JH' },
  { id: 'BIHAR_VLTD', label: 'Bihar VLTD registration', state: 'BR' },
  { id: 'KHANIJ_ONLINE', label: 'Chhattisgarh Khanij Online', state: 'CG' },
  { id: 'MP_MRD', label: 'MP MRD', state: 'MP' },
  { id: 'OTHER', label: 'Other portal', state: null },
];

export function portalLabel(id) {
  return COMPLIANCE_PORTALS.find((p) => p.id === id)?.label || 'Portal not named';
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The expiry state of one registration: `{ tone, text }`. No expiry on record
 * is said out loud, never assumed valid. "Expiring" comes from the server
 * (`expiring`, the org's own renewal window), not from a cutoff here.
 */
export function expiryState(validUpto, { expiring = false, now = Date.now() } = {}) {
  if (!validUpto) return { tone: 'neutral', text: 'No expiry on record' };
  const at = new Date(validUpto).getTime();
  if (Number.isNaN(at)) return { tone: 'neutral', text: 'No expiry on record' };
  const days = Math.ceil((at - now) / DAY_MS);
  if (days < 0)
    return { tone: 'bad', text: `Expired ${-days} ${-days === 1 ? 'day' : 'days'} ago` };
  if (expiring) {
    return {
      tone: 'warn',
      text: days === 0 ? 'Expires today' : `Expires in ${days} ${days === 1 ? 'day' : 'days'}`,
    };
  }
  return { tone: 'ok', text: 'Valid' };
}

let seq = 0;
/** An editable row with a stable client key (server rows keep their _id). */
export function editableRow(row = {}) {
  seq += 1;
  return {
    key: row._id || `new-${seq}`,
    _id: row._id || null,
    portal: row.portal || 'I3MS_TRUCK',
    state: row.state || '',
    registrationNumber: row.registrationNumber || '',
    validFrom: row.validFrom ? String(row.validFrom).slice(0, 10) : '',
    validUpto: row.validUpto ? String(row.validUpto).slice(0, 10) : '',
    note: row.note || '',
  };
}

/** Editable rows → the PUT body's `registrations` (dates as IST end-of-day for expiry). */
export function registrationsPayload(rows) {
  return rows.map((row) => ({
    ...(row._id ? { _id: row._id } : {}),
    portal: row.portal,
    state: row.state ? row.state.trim().toUpperCase().slice(0, 2) : null,
    registrationNumber: row.registrationNumber.trim() || null,
    validFrom: row.validFrom ? new Date(`${row.validFrom}T00:00:00+05:30`).toISOString() : null,
    validUpto: row.validUpto ? new Date(`${row.validUpto}T23:59:59+05:30`).toISOString() : null,
    note: row.note.trim() || null,
  }));
}

/** How many registrations need attention (expired or expiring). */
export function attentionCount(registrations = [], now = Date.now()) {
  return registrations.filter((r) =>
    ['bad', 'warn'].includes(expiryState(r.validUpto, { expiring: r.expiring === true, now }).tone),
  ).length;
}
