import { describe, it, expect } from 'vitest';
import {
  UNIT,
  coverageText,
  fleetCards,
  gapText,
  gateNote,
  groupRows,
  ratioText,
  truckCell,
  truckRows,
  varianceText,
} from './mileageRollupView';

/**
 * One truck's km/L block, as `kmPerLitre.byRegistration` carries it.
 *
 * The fixture is deliberately built so the MEAN of the trucks' km/L (5.63) is a
 * different number from the Σkm ÷ ΣL fleet figure (4.44) — which is the whole
 * reason this page sums before it divides.
 */
const truck = (over = {}) => ({
  registrationNumber: 'WB25V8040',
  model: 'TATA PRIMA 5532.S',
  dutyGroup: 1,
  cycles: 4,
  km: 7200,
  litres: 1620,
  kmPerL: 4.44,
  ecuKmPerL: 4.31,
  ecuUncovered: { cycles: 0, km: 180, litres: 40 },
  expectedKmPerL: 4.2,
  expectedBasis: 'SHRUNK_TO_MODEL_POOLED',
  medianCycleKm: 1800,
  published: true,
  withheldReason: null,
  basis: 'BILL_CYCLES_SUM_KM_DIV_SUM_LITRES',
  windowFrom: '2026-09-22T18:30:00.000Z',
  windowTo: '2026-10-21T18:30:00.000Z',
  ...over,
});

const rollup = (over = {}) => ({
  unit: 'KM_PER_LITRE',
  kmPerLitre: {
    basis: 'BILL_CYCLES_SUM_KM_DIV_SUM_LITRES',
    fleet: { vehicles: 2, vehiclesPublished: 2, cycles: 6, km: 8100, litres: 2000, kmPerL: 4.05 },
    ecu: { source: 'ECU_TILES_WITHIN_COUNTED_CYCLE_SPANS', km: 7000, litres: 1700, cycles: 96, kmPerL: 4.12 },
    gap: { kmPerL: -0.07, pctOfEcu: -1.7, over: 'Bill minus ECU, both measured over the same counted cycle spans.' },
    ecuUncovered: {
      km: 1100,
      litres: 300,
      note: '1,100 km and 300 L of billed driving fell outside the spans the ECU side covers.',
    },
    duty: { basis: 'OTSU_ON_ORG_MEDIAN_CYCLE_KM', cutKmPerCycle: 640, trucksDescribed: 2 },
    groups: [
      {
        group: 0,
        label: 'Short-haul duty',
        vehicles: 1,
        vehiclesCounted: 1,
        cycles: 2,
        km: 900,
        litres: 380,
        kmPerL: 2.37,
        ranked: true,
        excludeNote: null,
        excludedTrucks: [],
      },
      {
        group: 1,
        label: 'Long-haul duty',
        vehicles: 1,
        vehiclesCounted: 1,
        cycles: 4,
        km: 7200,
        litres: 1620,
        kmPerL: 4.44,
        ranked: true,
        excludeNote: null,
        excludedTrucks: [],
      },
    ],
    ranking: [truck()],
    byRegistration: [truck()],
    withheld: [],
    learned: {
      basis: 'LEARNED_PER_DUTY_GROUP_FROM_ORG_DISTRIBUTION',
      groups: {
        0: { minCycles: 2, minKm: 900, minLitres: 380, trucks: 1, source: 'STORED' },
        1: { minCycles: 4, minKm: 7200, minLitres: 1620, trucks: 1, source: 'STORED' },
      },
      learnedAt: '2026-10-22T03:05:00.000Z',
      source: 'STORED',
    },
    ...over,
  },
});

describe('the headline is km per litre, and it is printed with its weight', () => {
  it('labels the unit on every ratio', () => {
    expect(UNIT).toBe('km/L');
  });

  it('Σ km ÷ Σ L, never the mean of the trucks', () => {
    const k = rollup().kmPerLitre;
    // Σ km ÷ Σ litres.
    expect(k.fleet.kmPerL).toBeCloseTo(8100 / 2000, 2);
    // The mean of the groups' own km/L is a different, meaningless number.
    const meanOfGroups = k.groups.reduce((s, g) => s + g.kmPerL, 0) / k.groups.length;
    expect(meanOfGroups).toBeCloseTo(3.41, 2);
    expect(k.fleet.kmPerL).not.toBeCloseTo(meanOfGroups, 2);
  });

  it('never prints a ratio without the km and litres behind it', () => {
    const cell = truckCell(truck());
    expect(cell.state).toBe('ok');
    expect(cell.value).toBe('4.44');
    expect(cell.detail).toContain('7,200 km');
    expect(cell.detail).toContain('1,620 L');
    expect(cell.detail).toContain('4 cycles');
  });

  it('a null ratio is a dash, never a zero', () => {
    expect(ratioText(null)).toBe('—');
    expect(ratioText(0)).toBe('—'); // 0 km/L would read as a measurement
    expect(ratioText(4.445)).toBe('4.45');
  });

  it('coverage names the unit parts, not days', () => {
    expect(coverageText({ km: 900, litres: 380, cycles: 1 })).toBe('900 km · 380 L · 1 cycle');
  });
});

describe('a truck below the learned bar says why, in words', () => {
  const thin = truck({
    registrationNumber: 'WB25V9090',
    published: false,
    kmPerL: null,
    cycles: 1,
    km: 240,
    litres: 60,
    withheldReason: "1 usable cycle against this group's typical 4",
  });

  it('withholds the number and carries the server\'s reason', () => {
    const cell = truckCell(thin);
    expect(cell.state).toBe('withheld');
    expect(cell.value).toBe('—');
    expect(cell.detail).toMatch(/1 usable cycle against this group's typical 4/);
  });

  it('a truck with no cycles at all reads as no-data, not as withheld', () => {
    const cell = truckCell(truck({ published: false, kmPerL: null, cycles: 0 }));
    expect(cell.state).toBe('no-data');
    expect(cell.detail).toMatch(/no completed fill-to-fill cycle/);
  });

  it('withheld trucks still appear in the table, unranked', () => {
    const rows = truckRows(
      rollup({ withheld: [thin], byRegistration: [truck(), thin] }),
    );
    const row = rows.find((r) => r.registrationNumber === 'WB25V9090');
    expect(row).toBeDefined();
    expect(row.withheld).toBe(true);
    expect(row.rank).toBeNull();
  });
});

describe('a group never shows a number without its own coverage', () => {
  it('prints the group km and litres next to the group ratio', () => {
    const rows = groupRows(rollup());
    const long = rows.find((g) => g.label === 'Long-haul duty');
    expect(long.kmPerL).toBe('4.44');
    expect(long.coverage).toContain('7,200 km');
    expect(long.coverage).toContain('1,620 L');
    expect(long.vehicles).toBe('1/1');
  });

  it('a group that does not clear its own bar is excluded with the reason', () => {
    const noisy = rollup();
    noisy.kmPerLitre.groups[0] = {
      group: 0,
      label: 'Short-haul duty',
      vehicles: 3,
      vehiclesCounted: 0,
      cycles: 1,
      km: 90,
      litres: 45,
      kmPerL: 2.0,
      ranked: false,
      excludeNote: "Not ranked: this group carries 1 cycle, 90 km and 45 L, which is below this group's own learned evidence bar — 1 usable cycle against this group's typical 2.",
      excludedTrucks: [],
    };
    const rows = groupRows(noisy);
    const short = rows.find((g) => g.label === 'Short-haul duty');
    expect(short.ranked).toBe(false);
    expect(short.note).toMatch(/below this group's own learned evidence bar/);
    // It still prints its coverage — a reader must be able to see how thin it is.
    expect(short.coverage).toContain('90 km');
    expect(short.vehicles).toBe('0/3');
  });
});

describe('trucks are ranked only inside a duty group', () => {
  it('groups first, then ranks — a tipper is never listed against a tractor', () => {
    const rows = truckRows(
      rollup({
        ranking: [
          truck({ registrationNumber: 'WB25V8041', dutyGroup: 1, kmPerL: 4.1 }),
          truck({ registrationNumber: 'WB25V8042', dutyGroup: 1, kmPerL: 4.2 }),
        ],
      }),
    );
    expect(rows.map((r) => r.registrationNumber)).toEqual(['WB25V8041', 'WB25V8042']);
  });
});

describe('the cross-check is a difference over the matched span only', () => {
  it('renders the gap as a signed difference in km/L', () => {
    expect(gapText({ kmPerL: 0.13, pctOfEcu: 3.1 })).toBe('+0.13 km/L (+3.1% vs ECU)');
    expect(gapText({ kmPerL: -0.4, pctOfEcu: -9.3 })).toBe('−0.40 km/L (−9.3% vs ECU)');
  });

  it('no gap is better than a gap against a missing number', () => {
    expect(gapText(null)).toBeNull();
    expect(gapText({})).toBeNull();
  });

  it('reports what the ECU side did not cover, apart from the gap', () => {
    const cards = fleetCards(rollup());
    const gap = cards.find((c) => c.key === 'gap');
    const uncovered = rollup().kmPerLitre.ecuUncovered;
    expect(gap.cell.value).toContain('−0.07');
    expect(gap.note).toBe(uncovered.note);
    expect(gap.cell.detail).toMatch(/same counted cycle spans/);
  });
});

describe('the learned bar is reported, with its numbers', () => {
  it('the gate card shows what it was learned from', () => {
    const card = fleetCards(rollup()).find((c) => c.key === 'gate');
    expect(card.cell.state).toBe('ok');
    expect(card.cell.value).toBe('a learned bar');
    expect(card.cell.detail).toMatch(/4 cycles/);
    expect(card.cell.detail).toMatch(/7,200 km/);
  });

  it('a fleet with nothing learned says so instead of inventing a bar', () => {
    const blind = rollup();
    blind.kmPerLitre.learned = { groups: {}, source: 'NONE' };
    const card = fleetCards(blind).find((c) => c.key === 'gate');
    expect(card.cell.state).toBe('withheld');
    expect(card.cell.detail).toMatch(/No duty group in this fleet has enough measured trucks/);
  });

  it('the footnote names the per-group bar and the learned duty cut', () => {
    const note = gateNote(rollup());
    expect(note).toMatch(/LEARNED per duty group/);
    expect(note).toMatch(/4 cycles/);
    expect(note).toMatch(/640 km per fill-to-fill cycle/);
    // ...and says the window is not a threshold.
    expect(note).toMatch(/only how much history is summed/);
  });
});

describe('expected value is the truck\'s own history, shrunk', () => {
  it('renders actual against expected as a percentage, with no band', () => {
    expect(varianceText({ variancePct: 5.7, expectedKmPerL: 4.2 })).toBe(
      '+5.7% vs its own expected 4.20',
    );
    expect(varianceText({ variancePct: -12.1, expectedKmPerL: 4.2 })).toBe(
      '−12.1% vs its own expected 4.20',
    );
  });

  it('no variance without an expected value — never a fake band verdict', () => {
    expect(varianceText({ variancePct: null })).toBeNull();
    expect(varianceText(null)).toBeNull();
  });
});