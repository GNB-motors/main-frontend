import { describe, it, expect } from 'vitest';
import {
  GROUPINGS,
  costView,
  rowView,
  multiSapNote,
  totalsOf,
  lossLaneView,
  byLoss,
  masterStatus,
  sourceWords,
} from './sapPerformanceModel';

const OVER_ROW = {
  group: 'JAMSEDPUR PLANT → RANCHI',
  label: 'JAMSEDPUR PLANT → RANCHI',
  trips: 12,
  within: 8,
  over: 3,
  under: 1,
  noKm: 0,
  multiSapTrips: 5,
  extraKm: 63,
  savedKm: 12,
  sapKmPaid: 2028,
  vehicles: 3,
  trucks: ['JH01AB1234', 'JH01CD9999', 'JH01EF7777'],
  kmPerL: 3.75,
  kmPerLSource: 'ORG_MEDIAN',
  inrPerL: 92.5,
  inrPerLSource: 'ORG_MEDIAN_RATE',
  extraLitres: 16.8,
  extraInr: 1554,
  noMoneyReason: null,
  worstDeltaPct: 18.2,
};

describe('costView — a figure and where it came from, or a reason', () => {
  it('shows the money with its litres and both sources', () => {
    const v = costView(OVER_ROW);
    expect(v.tone).toBe('money');
    expect(v.text).toContain('₹1,554');
    expect(v.text).toContain('16.8 L');
    expect(v.note).toContain('org median km/L');
    expect(v.note).toContain('org median rate');
  });

  it('says this truck when the group is one truck', () => {
    const v = costView({
      ...OVER_ROW,
      trucks: ['JH01AB1234'],
      kmPerLSource: 'THIS_TRUCK',
      inrPerLSource: 'THIS_TRUCK_RATE',
    });
    expect(v.note).toContain('this truck km/L');
    expect(v.note).toContain('this truck’s fill rate');
  });

  it('shows a dash and the reason, never a zero, when it cannot be priced', () => {
    const v = costView({
      ...OVER_ROW,
      kmPerL: null,
      kmPerLSource: 'NONE',
      extraLitres: null,
      extraInr: null,
      noMoneyReason: 'this truck has no measured km/L yet',
    });
    expect(v.text).toBe('—');
    expect(v.text).not.toContain('₹0');
    expect(v.note).toBe('this truck has no measured km/L yet');
  });

  it('does not complain about money when there was no extra km to price', () => {
    const v = costView({ ...OVER_ROW, extraKm: 0, extraInr: null, extraLitres: null });
    expect(v.text).toBe('—');
    expect(v.note).toBeNull();
  });

  it('words every source code, so none can reach the screen raw', () => {
    ['THIS_TRUCK', 'ORG_MEDIAN', 'NONE'].forEach((c) => expect(sourceWords(c)).toBeTruthy());
    ['THIS_TRUCK_RATE', 'ORG_MEDIAN_RATE', 'CONFIG_FALLBACK'].forEach((c) =>
      expect(sourceWords(c)).toBeTruthy(),
    );
  });
});

describe('rowView / multiSapNote — several SAP values are shown, never merged', () => {
  it('keeps the applied km apart from the count of multi-value lanes', () => {
    const v = rowView(OVER_ROW);
    expect(v.extraKmText).toBe('63 km');
    expect(v.savedKmText).toBe('12 km');
    expect(v.multiSap).toBe(true);
    expect(v.multiSapTrips).toBe(5);
  });

  it('warns in words how many trips sit on a multi-value lane', () => {
    const note = multiSapNote(OVER_ROW);
    expect(note).toContain('5 of its 12 trips');
    expect(note).toContain('more than one km');
    expect(note).toContain('none were averaged');
    expect(note).toContain('across its trucks');
  });

  it('says nothing at all when the lane lists one value', () => {
    expect(multiSapNote({ ...OVER_ROW, multiSapTrips: 0 })).toBeNull();
  });
});

describe('totalsOf', () => {
  it('adds only the rows that carry money, and counts the rest', () => {
    const t = totalsOf([OVER_ROW, { ...OVER_ROW, extraInr: null }]);
    expect(t.priced).toBe(1);
    expect(t.unpriced).toBe(1);
    expect(t.extraInr).toBe(1554);
    expect(t.text).toContain('1 row not priced');
  });

  it('refuses to report ₹0 when nothing at all could be priced', () => {
    const t = totalsOf([{ ...OVER_ROW, extraInr: null }, { ...OVER_ROW, extraInr: null }]);
    expect(t.extraInr).toBeNull();
    expect(t.text).toContain('no row can be priced yet');
    expect(t.text).not.toContain('₹0');
  });

  it('says plainly when the window holds nothing', () => {
    expect(totalsOf([]).text).toBe('No matched trips in this window');
  });
});

describe('lossLaneView — A4 km, priced here', () => {
  const LANE = {
    lane: 'JAMSEDPUR → RANCHI',
    trips: 12,
    shortfallKmPerTrip: 40,
    shortfallKmPerMonth: 480,
    shortfallInrPerTrip: 1057,
    shortfallInrPerMonth: 12686,
    litresPerMonth: 137.14,
    kmPerL: 3.5,
    kmPerLSource: 'ORG_MEDIAN',
    inrPerL: 92.5,
    inrPerLSource: 'ORG_MEDIAN_RATE',
    noMoneyReason: null,
  };

  it('shows the per-trip and per-month shortfall in km and in rupees', () => {
    const v = lossLaneView(LANE);
    expect(v.kmPerTripText).toBe('40 km');
    expect(v.kmPerMonthText).toBe('480 km');
    expect(v.perTripText).toBe('₹1,057');
    expect(v.perMonthText).toBe('₹12,686');
  });

  it('always carries the caveat that a lane is not a truck', () => {
    expect(lossLaneView(LANE).note).toContain('a lane is not a truck');
  });

  it('shows the km and a reason when the rupees cannot be worked out', () => {
    const v = lossLaneView({
      ...LANE,
      shortfallInrPerTrip: null,
      shortfallInrPerMonth: null,
      kmPerL: null,
      noMoneyReason: "this org has no measured km/L yet",
    });
    expect(v.kmPerMonthText).toBe('480 km');
    expect(v.perMonthText).toBe('—');
    expect(v.priced).toBe(false);
    expect(v.note).toContain('no measured km/L');
  });

  it('ranks the biggest loss first', () => {
    const rows = [
      { shortfallInrPerMonth: 100, shortfallKmPerMonth: 10 },
      { shortfallInrPerMonth: null, shortfallKmPerMonth: 900 },
    ];
    expect([...rows].sort(byLoss)[0].shortfallKmPerMonth).toBe(900);
  });
});

describe('masterStatus — the seam is honest about being empty', () => {
  it('says the master has not arrived and will not be faked', () => {
    const s = masterStatus(null);
    expect(s.imported).toBe(false);
    expect(s.tone).toBe('waiting');
    expect(s.title).toMatch(/has not been imported/i);
    expect(s.text).toMatch(/owner has it and has not sent it/i);
    expect(s.text).toMatch(/rather than guessing/i);
  });

  it('reports the verdicts once rows exist', () => {
    const s = masterStatus({
      counts: { MATCHED: 30, PARTIAL: 2, UNMAPPED: 5, REJECTED: 1 },
      placesLinked: 32,
    });
    expect(s.imported).toBe(true);
    expect(s.tone).toBe('partial');
    expect(s.title).toContain('38 master rows');
    expect(s.text).toContain('5 with no place');
    expect(s.text).toContain('never deleted');
  });
});

describe('GROUPINGS', () => {
  it('offers what the API serves and does not offer customer', () => {
    expect(GROUPINGS.map((g) => g.id).sort()).toEqual(['driver', 'lane', 'month', 'vehicle']);
    expect(GROUPINGS.map((g) => g.id)).not.toContain('customer');
  });
});