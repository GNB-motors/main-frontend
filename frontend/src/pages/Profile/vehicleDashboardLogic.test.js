import { describe, it, expect } from 'vitest';
import {
  daysUntil,
  bucketFor,
  paperStatus,
  computeVehicleDashboardKpis,
  DOC_COLS,
  EXPIRED_FILTER_PILLS,
} from './vehicleDashboardLogic';

const NOW = new Date('2026-03-15T00:00:00.000Z');

describe('daysUntil', () => {
  it('returns null for a missing or invalid date', () => {
    expect(daysUntil(null, NOW)).toBeNull();
    expect(daysUntil(undefined, NOW)).toBeNull();
    expect(daysUntil('not-a-date', NOW)).toBeNull();
  });

  it('is positive for a future date and negative for a past one', () => {
    expect(daysUntil('2026-03-25', NOW)).toBe(10);
    expect(daysUntil('2026-03-05', NOW)).toBe(-10);
  });

  it('is zero for today', () => {
    expect(daysUntil('2026-03-15', NOW)).toBe(0);
  });
});

describe('bucketFor', () => {
  it('is "missing" when the document was never uploaded', () => {
    expect(bucketFor(undefined, NOW)).toBe('missing');
    expect(bucketFor({ uploaded: false }, NOW)).toBe('missing');
  });

  it('is "pending" when uploaded but expiry is not yet known (OCR pending)', () => {
    expect(bucketFor({ uploaded: true, expiryDate: null }, NOW)).toBe('pending');
  });

  it('is "expired" once past the expiry date', () => {
    expect(bucketFor({ uploaded: true, expiryDate: '2026-03-01' }, NOW)).toBe('expired');
  });

  it('is "critical" under 15 days out, "warning" between 15 and 30, "healthy" beyond', () => {
    expect(bucketFor({ uploaded: true, expiryDate: '2026-03-20' }, NOW)).toBe('critical'); // 5d
    expect(bucketFor({ uploaded: true, expiryDate: '2026-03-30' }, NOW)).toBe('warning'); // 15d
    expect(bucketFor({ uploaded: true, expiryDate: '2026-05-01' }, NOW)).toBe('healthy'); // 47d
  });
});

describe('a date beats a failed reading, and only a person verifies', () => {
  it('counts a paper past its date as expired although the machine could not read it', () => {
    const paper = { uploaded: true, expiryDate: '2026-03-01', isRejected: true };
    expect(bucketFor(paper, NOW)).toBe('expired');
    expect(bucketFor({ ...paper, expiryDate: '2026-03-20' }, NOW)).toBe('critical');
    expect(bucketFor({ ...paper, expiryDate: null }, NOW)).toBe('rejected');
  });

  it('says who or what looked at the paper', () => {
    const label = (paper) => paperStatus({ uploaded: true, ...paper }, NOW).label;
    expect(label({ ocrStatus: 'PENDING' })).toBe('Being read');
    expect(label({ isRejected: true })).toBe('Could not read');
    expect(label({ ocrStatus: 'MANUAL_REVIEW' })).toBe('To check');
    expect(label({ isVerified: true, expiryDate: '2027-03-15' })).toBe('Verified');
  });

  it('does not take a check for a date, except on papers that never expire', () => {
    const status = (paper) => paperStatus({ uploaded: true, ...paper }, NOW);
    expect(status({ isVerified: true })).toMatchObject({
      bucket: 'pending',
      label: 'Date not known',
    });
    expect(status({ readAutomatically: true, ocrStatus: 'SUCCESS' }).label).toBe('Date not known');
    expect(status({ isVerified: true, noExpiry: true }).label).toBe('Verified');
    expect(status({ readAutomatically: true, noExpiry: true }).label).toBe('Read automatically');
  });

  it('stops saying "Being read" when the reading never finished', () => {
    const label = (uploadedAt) =>
      paperStatus({ uploaded: true, ocrStatus: 'PENDING', uploadedAt }, NOW).label;
    expect(label('2026-03-14T23:55:00.000Z')).toBe('Being read');
    expect(label('2026-03-14T23:00:00.000Z')).toBe('To check');
  });

  it('takes a typed date as it is, also before anybody added the photo', () => {
    const status = (expiryDate) =>
      paperStatus({ id: 'd1', uploaded: false, files: [], expiryDate }, NOW);
    expect(status('2027-03-15')).toMatchObject({ bucket: 'healthy', label: 'Valid, no photo' });
    expect(status('2026-03-01').bucket).toBe('expired');
    expect(status(null).bucket).toBe('missing');
  });

  it('says why a paper does not apply', () => {
    expect(paperStatus({ uploaded: false, notNeeded: 'No driver linked' }, NOW)).toMatchObject({
      bucket: 'none',
      label: 'No driver linked',
    });
  });
});

describe('computeVehicleDashboardKpis', () => {
  it('returns all zeros for an empty fleet', () => {
    expect(computeVehicleDashboardKpis([], NOW)).toEqual({
      total: 0,
      expired: 0,
      critical: 0,
      warning: 0,
      healthy: 0,
      pending: 0,
      missing: 0,
      totalDocSlots: 0,
    });
  });

  it('counts one doc slot per vehicle per document type', () => {
    const rows = [{ documents: {} }, { documents: {} }];
    expect(computeVehicleDashboardKpis(rows, NOW).totalDocSlots).toBe(
      rows.length * DOC_COLS.length,
    );
  });

  it('does not count a paper that does not apply', () => {
    const rows = [{ documents: { LICENCE: { notNeeded: 'No driver linked' } } }];
    const kpis = computeVehicleDashboardKpis(rows, NOW, [{ key: 'LICENCE' }, ...DOC_COLS]);
    expect(kpis.totalDocSlots).toBe(DOC_COLS.length);
    expect(kpis.missing).toBe(DOC_COLS.length);
  });

  it('buckets each document slot across the fleet', () => {
    const rows = [
      { documents: { RC: { uploaded: true, expiryDate: '2026-05-01' } } }, // healthy
      { documents: { RC: { uploaded: true, expiryDate: '2026-03-01' } } }, // expired
      { documents: { RC: { uploaded: true, expiryDate: null } } }, // pending
    ];
    const kpis = computeVehicleDashboardKpis(rows, NOW);
    expect(kpis.total).toBe(3);
    expect(kpis.healthy).toBe(1);
    expect(kpis.expired).toBe(1);
    expect(kpis.pending).toBe(1);
    // every other doc slot across all 3 rows (6 columns × 3 rows) has no entry at all → missing
    expect(kpis.missing).toBe(rows.length * (DOC_COLS.length - 1));
  });
});

describe('EXPIRED_FILTER_PILLS', () => {
  it('defines 7 WheelsEye quick filter pills in correct order', () => {
    expect(EXPIRED_FILTER_PILLS.map((p) => p.key)).toEqual([
      'RC',
      'FITNESS',
      'INSURANCE',
      'PUCC',
      'PERMIT',
      'NATIONAL_PERMIT',
      'ROAD_TAX',
    ]);
    expect(EXPIRED_FILTER_PILLS.map((p) => p.label)).toEqual([
      'Rc',
      'Fitness',
      'Insurance',
      'PUCC',
      'State Permit',
      'National Permit',
      'Road Tax',
    ]);
  });
});

it('uses IST calendar days for expiry at a midnight boundary', async () => {
  const { daysUntil, formatDocumentExpiry } = await import('./vehicleDashboardLogic');
  expect(daysUntil('2026-11-19T18:29:59Z', new Date('2026-11-19T18:30:00Z'))).toBe(-1);
  expect(daysUntil('2026-11-19T18:30:00Z', new Date('2026-11-19T18:30:00Z'))).toBe(0);
  expect(formatDocumentExpiry('2026-11-19T18:30:00Z')).toBe('20 Nov 2026');
});
