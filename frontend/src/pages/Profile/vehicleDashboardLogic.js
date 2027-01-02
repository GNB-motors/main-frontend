import { istDayString } from '../../utils/dateUtils';
import { isUploadedDoc } from './vehicleDocNormalization';

/**
 * Pure document-expiry logic for the Vehicle Dashboard (rule 21). `now` is
 * injectable everywhere so bucket/day-count math is deterministic in tests.
 */

// Document type → display label (matches WheelsEye standard).
export const DOC_COLS = [
  { key: 'RC', label: 'RC', fullLabel: 'Registration Certificate', short: 'RC' },
  { key: 'INSURANCE', label: 'Insurance', fullLabel: 'Vehicle Insurance', short: 'INS' },
  { key: 'PERMIT', label: 'State Permit', fullLabel: 'State Permit', short: 'SP' },
  { key: 'NATIONAL_PERMIT', label: 'National Permit', fullLabel: 'National Permit', short: 'NP' },
  { key: 'ROAD_TAX', label: 'Road Tax', fullLabel: 'Road Tax Certificate', short: 'RT' },
  { key: 'FITNESS', label: 'Fitness', fullLabel: 'Fitness Certificate', short: 'FIT' },
  { key: 'PUCC', label: 'PUCC', fullLabel: 'PUCC Certificate', short: 'PUC' },
];

// Quick filter pills matching WheelsEye top bar sequence & labels
export const EXPIRED_FILTER_PILLS = [
  { key: 'RC', label: 'Rc' },
  { key: 'FITNESS', label: 'Fitness' },
  { key: 'INSURANCE', label: 'Insurance' },
  { key: 'PUCC', label: 'PUCC' },
  { key: 'PERMIT', label: 'State Permit' },
  { key: 'NATIONAL_PERMIT', label: 'National Permit' },
  { key: 'ROAD_TAX', label: 'Road Tax' },
];

// Compare IST calendar days so a document's status does not depend on browser timezone.
export function daysUntil(d, now = new Date()) {
  if (!d || Number.isNaN(new Date(d).getTime()) || Number.isNaN(new Date(now).getTime()))
    return null;
  return Math.round((Date.parse(istDayString(d)) - Date.parse(istDayString(now))) / 86400000);
}

export function formatDocumentExpiry(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return null;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

// Bucket a doc into one of: 'missing' | 'expired' | 'critical' | 'warning' | 'healthy' | 'verified' | 'rejected' | 'pending' | 'none'.
// 'none' = this paper does not apply to this row (`notNeeded` says why).
export function bucketFor(docEntry, now = new Date()) {
  if (docEntry?.notNeeded) return 'none';
  const verified = docEntry?.isVerified || docEntry?.verificationStatus === 'VERIFIED';

  // The date comes first: a paper past its date is expired, also when the machine could not
  // read the photo, or there is no photo yet, and somebody typed the date.
  const days = daysUntil(docEntry?.expiryDate, now);
  if (days !== null) {
    if (days < 0) return 'expired';
    if (days < 15) return 'critical';
    if (days <= 30) return 'warning';
    return verified ? 'verified' : 'healthy';
  }

  if (!isUploadedDoc(docEntry)) return 'missing';
  // Aadhaar and PAN never expire. For every other paper a check without a date is not enough.
  if (verified) return docEntry.noExpiry ? 'verified' : 'pending';

  const unreadable =
    docEntry.isRejected ||
    docEntry.status === 'REJECTED' ||
    docEntry.verificationStatus === 'REJECTED';
  return unreadable ? 'rejected' : 'pending';
}

/** A photo is read within seconds. After this it is not "being read", it is waiting for a person. */
const READING_MS = 10 * 60 * 1000;
const isBeingRead = (docEntry, now) =>
  ['PENDING', 'PROCESSING'].includes(docEntry?.ocrStatus) &&
  (!docEntry.uploadedAt || now - new Date(docEntry.uploadedAt) < READING_MS);

/** Uploaded, no date known: what is still to do. */
const pendingLabel = (docEntry, now) => {
  if (docEntry?.noExpiry && docEntry.readAutomatically) return 'Read automatically';
  if (docEntry?.isVerified || docEntry?.readAutomatically || docEntry?.ocrStatus === 'SUCCESS')
    return 'Date not known';
  return isBeingRead(docEntry, now) ? 'Being read' : 'To check';
};

const WORDS = {
  missing: { label: 'Not uploaded', tone: 'missing' },
  expired: { label: 'Expired', tone: 'expired' },
  critical: { label: 'Expiring soon', tone: 'critical' },
  warning: { label: 'Expiring soon', tone: 'warning' },
  healthy: { label: 'Valid', tone: 'valid' },
  // Only a person makes a paper "Verified".
  verified: { label: 'Verified', tone: 'valid' },
  rejected: { label: 'Could not read', tone: 'pending' },
  pending: { tone: 'pending' },
  none: { tone: 'missing' },
};

const labelOf = (bucket, docEntry, now) => {
  if (bucket === 'none') return docEntry.notNeeded;
  if (bucket === 'pending') return pendingLabel(docEntry, now);
  if (bucket === 'healthy' && docEntry.uploaded === false) return 'Valid, no photo';
  return WORDS[bucket].label;
};

/** The state of a paper in words, the same everywhere: table, card and detail panel. */
export function paperStatus(docEntry, now = new Date()) {
  const bucket = bucketFor(docEntry, now);
  return { bucket, tone: WORDS[bucket].tone, label: labelOf(bucket, docEntry, now) };
}

// KPI rollups (document-level counts across the whole fleet).
export function computeVehicleDashboardKpis(rows, now = new Date(), cols = DOC_COLS) {
  let expired = 0;
  let critical = 0; // <15 days
  let warning = 0; // 15-30 days
  let healthy = 0; // >30 days (healthy or verified)
  let pending = 0; // uploaded, date unknown and not checked by a person
  let missing = 0; // genuinely not uploaded
  let totalDocSlots = 0;

  rows.forEach((v) => {
    cols.forEach(({ key }) => {
      const bucket = bucketFor(v.documents?.[key], now);
      if (bucket === 'none') return;
      totalDocSlots++;
      if (bucket === 'expired') expired++;
      else if (bucket === 'critical') critical++;
      else if (bucket === 'warning') warning++;
      else if (bucket === 'healthy' || bucket === 'verified') healthy++;
      else if (bucket === 'pending' || bucket === 'rejected') pending++;
      else missing++;
    });
  });

  return {
    total: rows.length,
    expired,
    critical,
    warning,
    healthy,
    pending,
    missing,
    totalDocSlots,
  };
}
