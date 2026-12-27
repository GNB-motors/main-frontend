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
    expect(label({ readAutomatically: true, ocrStatus: 'SUCCESS' })).toBe('Read automatically');
    expect(label({ ocrStatus: 'PENDING' })).toBe('Being read');
    expect(label({ isRejected: true })).toBe('Could not read');
    expect(label({ ocrStatus: 'MANUAL_REVIEW' })).toBe('To check');
    expect(label({ readAutomatically: true, isVerified: true })).toBe('Verified');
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
