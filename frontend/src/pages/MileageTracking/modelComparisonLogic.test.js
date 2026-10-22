import { describe, it, expect } from 'vitest';
import {
  methodNoteOf,
  coverageLabel,
  groupByDuty,
  dutyTitleOf,
  rankLabel,
  getVariancePercent,
  getPerformanceStatus,
  getPerformanceColor,
  buildVehicleChartData,
  defaultVehicleSelection,
  countAtRisk,
  modelSummaryExportRows,
} from './modelComparisonLogic';

/**
 * A row as the backend sends it: pooled from parts, with its coverage, its
 * learned tolerance and — crucially — either a rank inside its duty or the
 * sentence explaining why it did not get one.
 */
const row = (over = {}) => ({
  key: '5532S#D0',
  modelKey: '5532S',
  model: '5532.S',
  dutyGroup: 'D0',
  bill: { kmPerL: 1.81, km: 2040, litres: 1125, cycles: 4 },
  ecu: { kmPerL: 3.05, km: 1220, litres: 400, tiles: 1 },
  billEcuGapPct: -40.5,
  expected: { dutyPoolKmPerL: 1.92, catalogKmPerL: null, derivedKmPerL: null },
  sample: { trucks: 2, trucksMeasured: 2, cycles: 4, observedDays: 4, windowDays: 30, coveragePct: 13.3 },
  tolerancePct: 120,
  comparable: true,
  compareNote: 'Ranked inside duty group D0 only.',
  rank: 2,
  rankedInGroup: 2,
  vehicles: [],
  ...over,
});

describe('coverageLabel', () => {
  it('states trucks, cycles and days beside the number it explains', () => {
    expect(coverageLabel(row())).toBe('2 trucks · 4 cycles · 4 of 30 days (13.3%)');
  });

  it('never invents a window it was not given', () => {
    expect(
      coverageLabel(row({ sample: { trucks: 1, cycles: 2, observedDays: 5, windowDays: null } })),
    ).toBe('1 truck · 2 cycles · 5 days measured');
  });

  it('says so rather than rendering nothing when there is no coverage', () => {
    expect(coverageLabel(null)).toBe('No coverage data');
  });
});

describe('groupByDuty', () => {
  it('never merges models across duty groups', () => {
    const rows = [
      row({ key: 'a', dutyGroup: 'D0', model: 'A' }),
      row({ key: 'b', dutyGroup: 'D1', model: 'B' }),
      row({ key: 'c', dutyGroup: 'D0', model: 'C' }),
    ];
    const groups = groupByDuty(rows);
    expect(groups.map((g) => g.id)).toEqual(['D0', 'D1']);
    expect(groups[0].rows.map((r) => r.model)).toEqual(['A', 'C']);
    expect(groups[1].rows.map((r) => r.model)).toEqual(['B']);
  });
});

describe('dutyTitleOf', () => {
  it('names the learned cut so a reader can disagree with it', () => {
    const meta = { duty: { cutKmPerCycle: 735 } };
    expect(dutyTitleOf('D0', meta)).toContain('735');
    expect(dutyTitleOf('D1', meta)).toContain('735');
    expect(dutyTitleOf('D1', meta)).not.toBe(dutyTitleOf('D0', meta));
  });

  it('says plainly when the org needed no split', () => {
    expect(dutyTitleOf('D0', { duty: { cutKmPerCycle: null } })).toMatch(/no split/i);
  });
});

describe('rankLabel', () => {
  it('shows the place inside the duty when the backend ranked the row', () => {
    expect(rankLabel(row()).ranked).toBe(true);
    expect(rankLabel(row()).text).toBe('2 of 2 in this duty');
  });

  it('shows the reason instead of a place when the row was refused a rank', () => {
    const thin = row({ rank: null, rankedInGroup: null, compareNote: 'Measured on fewer days (1).' });
    const label = rankLabel(thin);
    expect(label.ranked).toBe(false);
    expect(label.text).toMatch(/fewer days/);
  });
});

describe('getVariancePercent', () => {
  it('is 0 when there is no pooled ratio to compare against', () => {
    expect(getVariancePercent(10, null)).toBe(0);
    expect(getVariancePercent(10, 0)).toBe(0);
    expect(getVariancePercent(null, 10)).toBe(0);
  });

  it('is negative when the truck underperforms its model', () => {
    expect(getVariancePercent(9, 10)).toBe(-10);
  });
});

describe('getPerformanceStatus — the ±5 / ±10 constants are gone', () => {
  it('judges against the model\'s OWN learned tolerance', () => {
    // A model with a 2% tolerance: -3% is a problem for this model.
    expect(getPerformanceStatus(-3, 2)).toBe('Watch');
    expect(getPerformanceStatus(-5, 2)).toBe('Poor');
    expect(getPerformanceStatus(0, 20)).toBe('Healthy');
  });

  it('reports Unmeasured rather than inventing a verdict when no tolerance exists', () => {
    expect(getPerformanceStatus(-50, null)).toBe('Unmeasured');
    expect(getPerformanceStatus(-50, 0)).toBe('Unmeasured');
  });
});

describe('getPerformanceColor', () => {
  it('maps each status to its color and falls back for an unknown one', () => {
    expect(getPerformanceColor('Healthy')).toBe('#10B981');
    expect(getPerformanceColor('Poor')).toBe('#EF4444');
    expect(getPerformanceColor('???')).toBe('#6B7280');
  });
});

describe('buildVehicleChartData', () => {
  it('uses the pooled Σkm÷ΣL as the reference and the learned tolerance as the band', () => {
    const result = buildVehicleChartData(
      row({
        bill: { kmPerL: 2.0 },
        tolerancePct: 10,
        vehicles: [
          { vehicleId: 'a', vehicleNumber: 'A', kmPerL: 1.5 }, // -25% → Poor at ±10%
          { vehicleId: 'b', vehicleNumber: 'B', kmPerL: 2.2 }, // +10% → Healthy
        ],
      }),
    );
    expect(result.map((v) => v.vehicleNumber)).toEqual(['B', 'A']);
    expect(result[0].status).toBe('Healthy');
    expect(result[1].status).toBe('Poor');
    expect(result[1].modelKmPerL).toBe(2.0);
  });

  it('drops trucks with no measured ratio instead of charting a zero', () => {
    const result = buildVehicleChartData(
      row({ vehicles: [{ vehicleId: 'a', vehicleNumber: 'A', kmPerL: null }] }),
    );
    expect(result).toEqual([]);
  });
});

describe('defaultVehicleSelection', () => {
  it('takes the top 3 and bottom 3 with no duplicates when they overlap', () => {
    const data = ['A', 'B', 'C', 'D'].map((n) => ({ vehicleNumber: n }));
    expect(defaultVehicleSelection(data)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('dedupes fully when there are 3 or fewer trucks total', () => {
    const data = ['A', 'B'].map((n) => ({ vehicleNumber: n }));
    expect(defaultVehicleSelection(data)).toEqual(['A', 'B']);
  });
});

describe('countAtRisk', () => {
  it('counts only trucks past the model\'s own tolerance', () => {
    const vehicles = [{ kmPerL: 8 }, { kmPerL: 9.6 }, { kmPerL: 11 }];
    expect(countAtRisk(vehicles, 10, 5)).toBe(1); // 8 is -20%
    expect(countAtRisk(vehicles, 10, 30)).toBe(0); // same fleet, wider band
  });

  it('is 0 — never a verdict — when the model has no tolerance', () => {
    expect(countAtRisk([{ kmPerL: 1 }], 10, null)).toBe(0);
    expect(countAtRisk(undefined, 10, 5)).toBe(0);
  });
});

describe('modelSummaryExportRows', () => {
  it('exports the coverage and the rank verbatim, including "not ranked"', () => {
    const rows = modelSummaryExportRows([
      row(),
      row({ key: 'x', rank: null, rankedInGroup: null, tolerancePct: null, compareNote: 'thin' }),
    ]);
    expect(rows[0].coverage).toContain('trucks');
    expect(rows[0].rank).toBe(2);
    expect(rows[1].rank).toBe('not ranked');
    expect(rows[1].atRisk).toBe(0);
  });
});

describe('methodNoteOf', () => {
  it('is null without meta', () => {
    expect(methodNoteOf(null)).toBeNull();
  });

  it('states the rollup, the learned duty cut, the exclusions and the no-average rule', () => {
    const note = methodNoteOf({
      excludedCycleCount: 1,
      plausibleKmPerL: { min: 1, max: 8 },
      belowMinVehicleCount: 2,
      minCycles: 3,
      duty: { cutKmPerCycle: 735, shortDutyTrucks: 4, longDutyTrucks: 2, groups: [] },
    });
    expect(note).toContain('Σkm ÷ ΣL');
    expect(note).toContain('735');
    expect(note).toContain('1 cycle with no distance');
    expect(note).toContain('never averaged');
  });

  it('says when no split was needed', () => {
    expect(methodNoteOf({ duty: { cutKmPerCycle: null } })).toMatch(/no duty split/i);
  });

  it('names the duties that hold too few models to compare', () => {
    const note = methodNoteOf({
      duty: { cutKmPerCycle: 700, groups: [{ id: 'D1', models: 1 }] },
    });
    expect(note).toContain('Duty D1 has only one model');
  });
});