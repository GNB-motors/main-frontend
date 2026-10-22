import { describe, it, expect } from 'vitest';
import {
  GROUPINGS,
  costView,
  rowView,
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
  extraKm: 63,
  savedKm: 12,
  sapKmPaid: 2028,
  vehicles: 3,
  trucks: ['JH01AB1234', 'JH01CD9999', 'JH01EF7777'],
  kmPerL: 2.86,
  kmPerLSource: 'PER_TRIP_SUM',
  inrPerL: 92.5,
  inrPerLSource: 'PER_TRIP_SUM',
  extraLitres: 22,
  extraInr: 2035,
  unpricedTrips: 0,
  unpricedKm: 0,
  noMoneyReason: null,
  worstDeltaPct: 18.2,
};

describe('costView — a figure and where it came from, or a reason', () => {
  it('shows the money with its litres and both sources', () => {
    const v = costView(OVER_ROW);
    expect(v.tone).toBe('money');
    expect(v.text).toContain('₹2,035');
    expect(v.text).toContain('22 L');
    expect(v.note).toContain('the sum over these trips\u2019 own trucks');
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
    ['THIS_TRUCK', 'PER_TRIP_SUM', 'CONFIG_PRICE', 'NONE'].forEach((c) =>
      expect(sourceWords(c)).toBeTruthy(),
    );
    ['THIS_TRUCK_RATE'].forEach((c) => expect(sourceWords(c)).toBeTruthy());
  });

  it('has no wording for an org median: nothing is priced on one any more', () => {
    expect(sourceWords('ORG_MEDIAN')).toBeNull();
    expect(sourceWords('ORG_MEDIAN_RATE')).toBeNull();
    expect(sourceWords('CONFIG_FALLBACK')).toBeNull();
  });
});

describe('rowView — the extra km, and the trips that could not be priced', () => {
  it('keeps the applied km apart from everything the page computed', () => {
    const v = rowView(OVER_ROW);
    expect(v.extraKmText).toBe('63 km');
    expect(v.savedKmText).toBe('12 km');
    expect(v.cost.text).toContain('₹2,035');
  });

  it('counts the trips it could not price instead of hiding them in the total', () => {
    const v = rowView({ ...OVER_ROW, unpricedTrips: 2, unpricedKm: 18 });
    expect(v.unpricedTrips).toBe(2);
    expect(v.unpricedKm).toBe(18);
  });

  it('counts nothing on a row where every trip priced itself', () => {
    const v = rowView(OVER_ROW);
    expect(v.unpricedTrips).toBe(0);
    expect(v.unpricedKm).toBe(0);
  });
});

describe('totalsOf', () => {
  it('adds only the rows that carry money, and counts the rest', () => {
    const t = totalsOf([OVER_ROW, { ...OVER_ROW, extraInr: null }]);
    expect(t.priced).toBe(1);
    expect(t.unpriced).toBe(1);
    expect(t.extraInr).toBe(2035);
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

describe('lossLaneView — the km here, the rupees priced per trip', () => {
  const LANE = {
    lane: 'JAMSEDPUR → RANCHI',
    trips: 12,
    shortfallKmPerTrip: 40,
    shortfallKmTotal: 480,
    shortfallInrTotal: 12686,
    litresTotal: 137.14,
    pricedTrips: 12,
    unpricedTrips: 0,
    unpricedKm: 0,
    kmPerL: 3.5,
    kmPerLSource: 'PER_TRIP_SUM',
    inrPerL: 92.5,
    inrPerLSource: 'PER_TRIP_SUM',
    noMoneyReason: null,
  };

  it('shows the shortfall per trip and over the window, in km and in rupees', () => {
    const v = lossLaneView(LANE);
    expect(v.kmPerTripText).toBe('40 km');
    expect(v.kmTotalText).toBe('480 km');
    expect(v.litresText).toBe('137.1 L');
    expect(v.totalText).toBe('₹12,686');
    expect(v.priced).toBe(true);
  });

  it('says the total is a sum over the trips\u2019 own trucks, not one truck\u2019s rate', () => {
    expect(lossLaneView(LANE).note).toContain('each trip priced on its own truck');
  });

  it('says how many trips it left out when some could not be priced', () => {
    const v = lossLaneView({ ...LANE, unpricedTrips: 3, unpricedKm: 120, pricedTrips: 9 });
    expect(v.priced).toBe(true);
    expect(v.note).toContain('3 of 12 could not be priced');
    expect(v.note).toContain('not in this total');
  });

  it('shows the km and a reason when the rupees cannot be worked out', () => {
    const v = lossLaneView({
      ...LANE,
      shortfallInrTotal: null,
      litresTotal: null,
      kmPerL: null,
      unpricedTrips: 12,
      unpricedKm: 480,
      noMoneyReason: 'this truck has no measured km/L yet',
    });
    expect(v.kmTotalText).toBe('480 km');
    expect(v.totalText).toBe('—');
    expect(v.priced).toBe(false);
    expect(v.note).toContain('no measured km/L');
  });

  it('ranks the biggest loss first', () => {
    const rows = [
      { shortfallInrTotal: 100, shortfallKmTotal: 10 },
      { shortfallInrTotal: null, shortfallKmTotal: 900 },
    ];
    expect([...rows].sort(byLoss)[0].shortfallKmTotal).toBe(900);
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