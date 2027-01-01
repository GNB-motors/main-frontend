/**
 * Paperwork state worked out on the page: an e-way bill's validity and
 * vehicle, a pass's checks, and the gate timeline order. Pure; tested in
 * paperModel.test.js. The server decides money and verification; these only
 * say what the user is looking at.
 */
import { isCancelledBill } from '../EwayBills/ewbModel';
import normalizeReg from './normalizeReg';

/** Expired, expiring, vehicle mismatch, Part-B and extend states of one e-way bill. */
export function ewbState(ewb, { tripReg, delivered = false, now = Date.now() } = {}) {
  const valid = ewb?.validUpto ? new Date(ewb.validUpto).getTime() : null;
  const onEwb = normalizeReg(ewb?.vehicleOnEwb);
  const trip = normalizeReg(tripReg);
  const cancelled = isCancelledBill(ewb?.status);
  const vehicleMismatch = Boolean(onEwb && trip && onEwb !== trip);
  return {
    expired: valid != null && valid < now && !delivered,
    validUntil: ewb?.validUpto || null,
    cancelled,
    vehicleMismatch,
    // The truck on the road is not on the bill: another one is, or none yet (Part-A only).
    needsPartB: !cancelled && (vehicleMismatch || Boolean(trip && !onEwb)),
    partBPending: ewb?.partB?.status === 'PENDING',
    partBFailed: ewb?.partB?.status === 'FAILED',
    extendNotAvailable: ewb?.extend?.status === 'NOT_AVAILABLE',
    extendUnconfirmed: ewb?.extend?.status === 'UNCONFIRMED',
  };
}

/** Flags on one pass, as words for pills: vehicle, expiry, verification. */
export function passFlags(pass, { tripReg, now = Date.now() } = {}) {
  const flags = [];
  const onPass = normalizeReg(pass?.vehicleReg);
  const trip = normalizeReg(tripReg);
  if (onPass && trip && onPass !== trip)
    flags.push({ tone: 'bad', text: 'Different truck on the pass' });
  if (pass?.validUpto && new Date(pass.validUpto).getTime() < now)
    flags.push({ tone: 'bad', text: 'Expired' });
  const status = pass?.verification?.status || 'UNVERIFIED';
  if (status === 'VERIFIED') flags.push({ tone: 'ok', text: 'Verified' });
  else if (status === 'MISMATCH') flags.push({ tone: 'bad', text: 'Portal disagrees' });
  else if (status === 'NOT_FOUND') flags.push({ tone: 'bad', text: 'Not found on the portal' });
  else flags.push({ tone: 'neutral', text: 'Not verified' });
  for (const check of pass?.checks || []) {
    if (check && check.ok === false && check.message)
      flags.push({ tone: 'warn', text: check.message });
  }
  return flags;
}

export const GATE_ORDER = [
  'NOMINATED',
  'REPORTED',
  'TARE',
  'LOADED',
  'GROSS',
  'GATE_OUT',
  'REJECTED',
];

const GATE_WORDS = {
  NOMINATED: 'Nominated',
  REPORTED: 'Gate-in',
  TARE: 'Tare weight',
  LOADED: 'Loaded',
  GROSS: 'Gross weight',
  GATE_OUT: 'Gate-out',
  REJECTED: 'Rejected at the gate',
};

/** Events in time order (stages can arrive out of order or be skipped). */
export function gateTimeline(events = []) {
  return events
    .filter((e) => e && e.at)
    .slice()
    .sort(
      (a, b) =>
        new Date(a.at) - new Date(b.at) ||
        GATE_ORDER.indexOf(a.stage) - GATE_ORDER.indexOf(b.stage),
    )
    .map((e) => ({
      ...e,
      label: GATE_WORDS[e.stage] || e.stage,
      rejected: e.stage === 'REJECTED',
    }));
}

/** An authorisation that ends before `arriveBy` (or has ended) is worth a warning. */
export function authorisationWarning(auth, { arriveBy = null, now = Date.now() } = {}) {
  if (!auth?.validUpto) return null;
  const until = new Date(auth.validUpto).getTime();
  if (until < now) return 'Expired';
  if (arriveBy && until < new Date(arriveBy).getTime()) return 'Ends before arrival';
  return null;
}
