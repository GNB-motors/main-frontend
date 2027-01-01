/**
 * E-way Bills page model: filters, validity, match state, pass flags.
 * Pure; tested in ewbModel.test.js.
 */
import { day, qtyText, words } from '../shared/opsFormat';

/** The status segments. `status` is sent as a comma-separated list; none = all. */
export const STATUS_FILTERS = Object.freeze([
  { id: 'review', label: 'Needs review', status: 'UNMATCHED,SUGGESTED' },
  { id: 'linked', label: 'Linked', status: 'LINKED' },
  { id: 'ignored', label: 'Ignored', status: 'IGNORED' },
  { id: 'all', label: 'All', status: null },
]);

export function statusParam(filterId) {
  return STATUS_FILTERS.find((f) => f.id === filterId)?.status || undefined;
}

const HOUR = 3600000;

/** CNL is the portal's own short word; bills stored before it was mapped still carry it. */
const CANCELLED_WORDS = ['CANCELLED', 'CANCELED', 'CNL'];

/** Was this bill cancelled at the portal? A cancelled bill covers no truck. */
export function isCancelledBill(status) {
  return CANCELLED_WORDS.includes(String(status || '').toUpperCase());
}

/**
 * Validity of a bill or pass: cancelled and expired are red; one the server
 * marks as expiring (`expiring`, from the org's own warning window) is amber.
 * There is no expiry cutoff here: the window is a server setting, like the
 * other thresholds.
 */
export function validityOf(validUpto, { status = null, expiring = false, now = Date.now() } = {}) {
  if (isCancelledBill(status)) return { tone: 'bad', text: 'Cancelled' };
  if (!validUpto) return { tone: 'neutral', text: '—', missing: true };
  const t = new Date(validUpto).getTime();
  if (Number.isNaN(t)) return { tone: 'neutral', text: '—', missing: true };
  if (t < now) return { tone: 'bad', text: `Expired ${day(validUpto)}` };
  if (expiring) {
    const hours = (t - now) / HOUR;
    return {
      tone: 'warn',
      text:
        hours < 48 ? `Expires in ${Math.max(1, Math.round(hours))} h` : `Expires ${day(validUpto)}`,
    };
  }
  return { tone: 'neutral', text: `Till ${day(validUpto)}` };
}

/**
 * One status for a bill seen from this page (decision D4): LINKED means linked
 * to a trip load OR to an ERP consignment; an ERP link is shown read-only.
 */
export function matchStateOf(ewb) {
  switch (ewb?.matchStatus) {
    case 'LINKED':
      if (ewb.tripLoadId) return { tone: 'ok', text: 'Linked to a load', actionable: false };
      if (ewb.matchedConsignmentId) {
        return { tone: 'ok', text: 'Linked on ERP', actionable: false, erp: true };
      }
      return { tone: 'ok', text: 'Linked', actionable: false };
    case 'SUGGESTED':
      return { tone: 'info', text: 'Trip suggested', actionable: true };
    case 'IGNORED':
      return { tone: 'neutral', text: 'Ignored', actionable: false };
    default:
      return { tone: 'neutral', text: 'No trip found', actionable: true };
  }
}

export function routeText(ewb) {
  const from = ewb?.fromPlace || null;
  const to = ewb?.toPlace || null;
  if (!from && !to) return null;
  return `${from || '—'} → ${to || '—'}`;
}

/** "17 Nov · Plant A → Site B" for a trip the user can pick. */
export function tripOptionLabel(trip) {
  if (!trip) return '';
  const at = trip.pickupAt || trip.pickup?.departedAt || trip.pickup?.arrivedAt;
  const from = trip.pickupName || trip.pickup?.name || 'Pickup not named';
  const to = trip.dropName || trip.drop?.name || 'drop not known';
  return `${day(at)} · ${from} → ${to}`;
}

const FLAG_TONES = { EXPIRED: 'bad', REUSED: 'bad', MISMATCH: 'bad', EXPIRING: 'warn' };
const FLAG_WORDS = {
  EXPIRED: 'Expired',
  EXPIRING: 'Expiring',
  MISMATCH: 'Mismatch',
  REUSED: 'Number used on another load',
};

export function passFlags(flags = []) {
  return flags.map((flag) => ({
    flag,
    tone: FLAG_TONES[flag] || 'neutral',
    text: FLAG_WORDS[flag] || words(flag),
  }));
}

export const PASS_FILTERS = Object.freeze([
  { id: 'all', label: 'All flagged', status: null },
  { id: 'expiring', label: 'Expiring', status: 'EXPIRING' },
  { id: 'expired', label: 'Expired', status: 'EXPIRED' },
  { id: 'mismatch', label: 'Mismatch', status: 'MISMATCH' },
  { id: 'reused', label: 'Reused', status: 'REUSED' },
]);

const VERIFY = {
  VERIFIED: { tone: 'ok', text: 'Verified' },
  NOT_FOUND: { tone: 'bad', text: 'Not found on portal' },
  MISMATCH: { tone: 'bad', text: 'Portal disagrees' },
  UNVERIFIED: { tone: 'neutral', text: 'Not verified' },
};

export function verificationOf(pass) {
  return VERIFY[pass?.verification?.status] || VERIFY.UNVERIFIED;
}

/** "Load 2 · Coal · 20 MT" for a load the user can pick. */
export function loadOptionLabel(load, index) {
  const qty = load?.loaded?.qty != null ? qtyText(load.loaded) : null;
  return [`Load ${index + 1}`, load?.material?.text, qty].filter(Boolean).join(' · ');
}

/** The loads the server asked to choose from when a trip has several (a 409), or null. */
export function loadsToPickFrom(error) {
  const ids = error?.status === 409 ? error.body?.data?.loadIds : null;
  return Array.isArray(ids) && ids.length ? ids : null;
}

/** Concatenate keyset pages, keeping the first copy of each row and applying local patches. */
export function mergeItems(first = [], pages = [], patches = {}) {
  const seen = new Set();
  const out = [];
  for (const row of [...(first || []), ...pages.flat()]) {
    if (!row || seen.has(row._id)) continue;
    seen.add(row._id);
    const patched = patches[row._id];
    if (patched === null) continue;
    out.push(patched ? { ...row, ...patched } : row);
  }
  return out;
}

/** A trip's id for the trip page link, from whichever shape carried it. */
export function tripIdOf(row) {
  return row?.tripId || row?.trip?.autoTripId || row?.autoTripId || null;
}
