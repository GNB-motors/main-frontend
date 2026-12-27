import { istDayString } from '../../utils/dateUtils';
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

import { isUploadedDoc } from './vehicleDocNormalization';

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

// Bucket a doc into one of: 'missing' | 'expired' | 'critical' | 'warning' | 'healthy' | 'verified' | 'rejected' | 'pending'.
export function bucketFor(docEntry, now = new Date()) {
  if (!isUploadedDoc(docEntry)) return 'missing';

  // The date comes first: a paper past its date is expired, also when the machine could not
  // read the photo and somebody typed the date.
  const days = daysUntil(docEntry.expiryDate, now);
  if (days !== null && days < 0) return 'expired';
  if (days !== null && days < 15) return 'critical';
  if (days !== null && days <= 30) return 'warning';

  if (docEntry.isVerified || docEntry.verificationStatus === 'VERIFIED') return 'verified';
  if (days !== null) return 'healthy';

  const unreadable =
    docEntry.isRejected ||
    docEntry.status === 'REJECTED' ||
    docEntry.verificationStatus === 'REJECTED';
  return unreadable ? 'rejected' : 'pending';
}

/** Uploaded, no date known, nobody looked at it: what the machine did with it so far. */
const pendingLabel = (docEntry) => {
  if (docEntry?.readAutomatically || docEntry?.ocrStatus === 'SUCCESS') return 'Read automatically';
  if (['PENDING', 'PROCESSING'].includes(docEntry?.ocrStatus)) return 'Being read';
  return 'To check';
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
  pending: { label: null, tone: 'pending' },
};

/** The state of a paper in words, the same everywhere: table, card and detail panel. */
export function paperStatus(docEntry, now = new Date()) {
  const bucket = bucketFor(docEntry, now);
  const { label, tone } = WORDS[bucket];
  return { bucket, tone, label: label || pendingLabel(docEntry) };
}

// KPI rollups (document-level counts across the whole fleet).
export function computeVehicleDashboardKpis(rows, now = new Date()) {
  let expired = 0;
  let critical = 0; // <15 days
  let warning = 0; // 15-30 days
  let healthy = 0; // >30 days (healthy or verified)
  let pending = 0; // uploaded, date unknown and not checked by a person
  let missing = 0; // genuinely not uploaded
  let totalDocSlots = 0;

  rows.forEach((v) => {
    DOC_COLS.forEach(({ key }) => {
      totalDocSlots++;
      const bucket = bucketFor(v.documents?.[key], now);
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
