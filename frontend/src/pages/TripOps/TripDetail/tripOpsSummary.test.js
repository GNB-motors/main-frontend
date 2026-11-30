import { describe, expect, it } from 'vitest';
import { tripOpsSummary, tripOpsNotices } from './tripOpsSummary';

const loads = [
  { _id: 'l1', status: 'OPEN', tonnes: 24.5, freight: { value: 20000, basis: 'ACTUAL' }, ewbs: [] },
  {
    _id: 'l2',
    status: 'OPEN',
    tonnes: null,
    freight: { value: null, basis: 'UNKNOWN', missing: ['rate'] },
    ewbs: [],
  },
];

describe('tripOpsSummary', () => {
  it('sums only known parts and counts what is missing', () => {
    const s = tripOpsSummary({ loads }, null, {});
    expect(s.loadCount).toBe(2);
    expect(s.tonnes).toEqual({ value: 24.5, known: 1, unknown: 1 });
    expect(s.freight).toEqual({ value: 20000, known: 1, unknown: 1 });
    expect(s.papers).toEqual({ value: null, known: 0, unknown: 2, notChecked: 0 });
  });

  it('keeps margin unknown when revenue is unknown', () => {
    const pnl = {
      revenue: { value: null, basis: 'UNKNOWN' },
      totalCost: { value: 5000, basis: 'ACTUAL' },
      margin: { value: -5000, basis: 'ACTUAL' },
    };
    const s = tripOpsSummary({ loads }, pnl, {});
    expect(s.margin.basis).toBe('UNKNOWN');
    expect(s.margin.value).toBeNull();
    expect(s.costs.value).toBe(5000);
  });

  it('keeps the papers total partial when a pack failed, never counting it as 0', () => {
    const s = tripOpsSummary({ loads }, null, {
      l1: { missingCount: 2 },
      l2: { error: new Error('x') },
    });
    expect(s.papers).toEqual({ value: 2, known: 1, unknown: 1, notChecked: 1 });
    expect(tripOpsSummary({ loads }, null, { l1: { error: 1 } }).papers.value).toBeNull();
  });

  it('never calls the papers complete while a pack is unknown, skipped or uncounted', () => {
    const s = tripOpsSummary({ loads }, null, {
      l1: { missingCount: 0 },
      l2: { skipped: true },
    });
    expect(s.papers).toEqual({ value: 0, known: 1, unknown: 1, notChecked: 1 });
    const uncounted = tripOpsSummary({ loads }, null, {
      l1: { missingCount: 0 },
      l2: { missingCount: null },
    });
    expect(uncounted.papers.unknown).toBe(1);
    // A pack still loading is unknown but not yet "not checked".
    expect(tripOpsSummary({ loads }, null, { l1: { missingCount: 0 } }).papers).toEqual({
      value: 0,
      known: 1,
      unknown: 1,
      notChecked: 0,
    });
  });

  it('has nothing to say before the loads arrive', () => {
    const s = tripOpsSummary(null, null);
    expect(s.loadCount).toBeNull();
    expect(s.tonnes).toBeNull();
  });
});

describe('tripOpsNotices', () => {
  it('names an expired e-way bill and a truck mismatch first', () => {
    const withEwb = [
      {
        _id: 'l1',
        status: 'OPEN',
        ewbs: [{ number: '381234', validUpto: '2026-11-01T00:00:00Z', vehicleOnEwb: 'WB11A1111' }],
      },
    ];
    const notices = tripOpsNotices(
      withEwb,
      { papers: { value: 1, known: 1, unknown: 0, notChecked: 0 }, freight: { unknown: 1 } },
      {
        tripReg: 'WB 11 F 4262',
        now: Date.parse('2026-11-29T00:00:00Z'),
      },
    );
    expect(notices[0]).toMatch(/381234 has expired/);
    expect(notices[1]).toMatch(/Part-B/);
    expect(notices[2]).toBe('1 paper missing from the document pack.');
    expect(notices[3]).toMatch(/Freight unknown on 1 load/);
  });

  it('says "at least" and names the loads not checked when the papers are partial', () => {
    const notices = tripOpsNotices([], {
      papers: { value: 2, known: 1, unknown: 2, notChecked: 2 },
    });
    expect(notices).toEqual([
      'At least 2 papers missing from the document pack.',
      'Document pack not checked on 2 loads.',
    ]);
  });
});
