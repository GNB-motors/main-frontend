import { describe, expect, it } from 'vitest';
import {
  attentionRows,
  attentionTone,
  fuelCost,
  healthParts,
  kpiValues,
  truckMatrix,
} from './digestRedesignModel';

// BD Roadlines, Mon 7 Dec 2026 (stored owner report and morning brief), trimmed.
const BRIEF = {
  totalRupees: 23884.05,
  partial: true,
  totalRule: 'per truck, the larger of excess idling and fuel over expected — never both',
  sections: [
    {
      key: 'excessIdling',
      rupees: 3337.18,
      vehicles: [{ registrationNumber: 'WB11J7362', rupees: 384.08, durationMin: 59.94 }],
    },
    {
      key: 'fuelOverModel',
      rupees: 21960.14,
      partial: true,
      suggestedAction: 'WB11K9162 used 19.11 litres more diesel…',
      vehicles: [
        { registrationNumber: 'WB11G1962', excessL: 18.72, normalL: 68.6, rupees: 1877.05 },
        { registrationNumber: 'WB11K9162', excessL: 19.11, normalL: 53.1, rupees: 1915.01 },
      ],
    },
  ],
};

describe('fuelCost', () => {
  it('retains costs and coverage without exposing price-source details', () => {
    const quote = {
      locationSource: 'REGISTRATION_PLATE',
      regionCode: 'UP',
      priceDate: '2026-12-18',
      inrPerL: 90,
    };
    const result = fuelCost({
      totalRupees: 900,
      sections: [
        {
          key: 'fuelOverModel',
          rupees: 900,
          pricingNote: 'Registration-state estimate',
          vehicles: [
            { registrationNumber: 'UP64BT2440', rupees: 900, excessL: 10, fuelPricing: quote },
          ],
        },
        {
          key: 'excessIdling',
          rupees: null,
          ignitionHours: 2,
          potentialRupees: 180,
          unpricedHours: 1,
        },
      ],
    });
    expect(result.total).toBe(900);
    expect(result.parts[0]).not.toHaveProperty('pricingNote');
    expect(result.parts[0].trucks[0]).not.toHaveProperty('fuelPricing');
    expect(result.parts[1]).toMatchObject({
      ignitionHours: 2,
      potentialRupees: 180,
      unpricedHours: 1,
    });
  });
  it('keeps both parts, the biggest truck first, and the overlap removed once', () => {
    const cost = fuelCost(BRIEF);
    expect(cost.total).toBe(23884.05);
    expect(cost.overlap).toBeCloseTo(1413.27, 2);
    expect(cost.parts.map((p) => p.key)).toEqual(['excessIdling', 'fuelOverModel']);
    expect(cost.parts[1].trucks[0]).toMatchObject({
      reg: 'WB11K9162',
      excessL: 19.11,
      normalL: 53.1,
    });
    expect(cost.parts[1].share).toBe(1);
  });

  it('has no overlap without the per-truck rule', () => {
    expect(fuelCost({ ...BRIEF, totalRule: undefined }).overlap).toBe(0);
  });

  it('is empty without a brief', () => {
    expect(fuelCost(null)).toMatchObject({ total: null, parts: [], overlap: 0 });
  });
});

describe('kpiValues', () => {
  const byId = {
    fleetNow: { numbers: { moving: 10, dark: 40 } },
    yesterdaysWork: { numbers: { trips: 62, km: 677.1, kmPartial: true } },
    trend: { numbers: { tripsVsPrev7Pct: 48.6, kmVsPrev7Pct: -65.1 } },
    dataHealth: { numbers: { trucks: 126 } },
  };

  it('reads a past day from the report, with its change against the last 7 days', () => {
    expect(kpiValues({ byId, brief: BRIEF, isToday: false })).toMatchObject({
      trucks: 126,
      moving: 10,
      trips: 62,
      tripsDelta: 48.6,
      km: 677.1,
      kmDelta: -65.1,
      kmPartial: true,
      lost: 23884.05,
      lostPartial: true,
      dark: 40,
      live: false,
    });
  });

  it('reads now from live positions on today, without a change figure', () => {
    const v = kpiValues({
      byId,
      brief: BRIEF,
      isToday: true,
      liveCounts: { all: 120, moving: 33, offline: 12 },
    });
    expect(v).toMatchObject({ trucks: 120, moving: 33, dark: 12, live: true, tripsDelta: null });
  });
});

describe('attentionRows', () => {
  it('reads the ready rows of a current server', () => {
    const rows = attentionRows({
      numbers: { attentionVersion: 2 },
      rows: [
        {
          kind: 'moneyTheft',
          count: 4,
          period: 'day',
          state: 'ok',
          rows: [{ registrationNumber: 'WB11F2962' }],
          numbers: { trucks: 14, checkedTrucks: 9 },
        },
        { kind: 'sos', count: 0, period: 'day', state: 'empty', rows: [] },
      ],
    });
    expect(rows[0]).toEqual({
      kind: 'moneyTheft',
      count: 4,
      period: 'day',
      state: 'ok',
      trucks: ['WB11F2962'],
      numbers: { trucks: 14, checkedTrucks: 9 },
    });
    expect(attentionTone(rows[0])).toBe('red');
    expect(attentionTone(rows[1])).toBe('quiet');
  });

  it('reads an older server, whose theft count also held route deviations', () => {
    const [row] = attentionRows({ rows: [{ kind: 'moneyTheft', count: 3 }] });
    expect(row).toMatchObject({ kind: 'fuelOrRoute', count: 3, state: 'ok', period: 'day' });
  });
});

describe('healthParts', () => {
  it('reads each part: marks lost, share left and the measured value', () => {
    const parts = healthParts({
      components: {
        theft: {
          weight: 30,
          penalty: 1.43,
          detail: '6 of 126 vehicle(s) with fuel to review (17 window(s)) in the last 7d',
        },
        utilization: { weight: 25, penalty: 11.38, detail: 'fleet empty-km 45.5%' },
        compliance: {
          weight: 25,
          penalty: 0,
          detail: '0 of 126 vehicle(s) with 0 document(s) expired or expiring within 30d',
        },
        mileage: { weight: 20, penalty: 3.93, detail: 'fleet 3.21 km/L vs target 4 km/L' },
      },
    });
    expect(parts.map((p) => [p.key, Math.round(p.left * 100), p.lost])).toEqual([
      ['theft', 95, 1.43],
      ['utilization', 54, 11.38],
      ['compliance', 100, 0],
      ['mileage', 80, 3.93],
    ]);
    expect(parts.map((p) => p.value)).toEqual([
      { n: 6, total: 126 },
      { pct: 45.5 },
      { n: 0, total: 126 },
      { kmpl: 3.21, target: 4 },
    ]);
  });

  it('keeps a part nobody could measure, with no marks, and the trucks without papers', () => {
    const [papers, mileage] = healthParts({
      components: {
        compliance: {
          weight: 0,
          penalty: null,
          unmeasured: true,
          missingVehicles: 11,
          totalVehicles: 11,
          value: { n: 0, total: 0 },
        },
        mileage: { weight: 40, penalty: 0, value: { kmpl: 2.6, target: 2.5 } },
      },
    });
    expect(papers).toMatchObject({
      key: 'compliance',
      unmeasured: true,
      value: null,
      missing: { n: 11, total: 11 },
    });
    expect(mileage).toMatchObject({ unmeasured: false, missing: null, value: { kmpl: 2.6 } });
  });
});

describe('truckMatrix', () => {
  it('draws one box per live truck, grouped by status, with counts', () => {
    const m = truckMatrix([
      { plate: 'WB11B', status: 'offline' },
      { plate: 'WB11C', status: 'moving' },
      { plate: 'WB11A', status: 'moving' },
      { plate: 'WB11D', status: 'idling' },
      { plate: null, status: 'moving' },
    ]);
    expect(m.boxes.map((b) => b.reg)).toEqual(['WB11A', 'WB11C', 'WB11D', 'WB11B']);
    expect(m.counts).toEqual({ moving: 2, idling: 1, stopped: 0, offline: 1 });
  });
});
