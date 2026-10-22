import { describe, it, expect } from 'vitest';
import {
  buildUsageTiles,
  distanceTiles,
  kplTiles,
  sapTiles,
  headerKpl,
  granularityLabel,
  windowLabel,
  sourceLabel,
  formatKm,
  formatKpl,
} from './vehicleUsageLogic';

const W = {
  ours: {
    source: 'FLEETEDGE_INSIGHT_TILES',
    km: 4000,
    litres: 1000,
    kmPerL: 4,
    windows: 40,
    providers: [],
    coveredFrom: '2026-03-01T00:00:00.000Z',
    coveredTo: '2026-03-31T00:00:00.000Z',
  },
  truth: {
    source: 'ODOMETER_WINDOW',
    odometerKm: 4100,
    groundKm: 4050,
    gapKm: 50,
    windows: 30,
    coveredFrom: '2026-03-05T00:00:00.000Z',
    coveredTo: '2026-03-31T00:00:00.000Z',
    kmPerL: null,
    kmPerLReason: 'Odometer windows carry no litres.',
  },
  // Ours covers ten more days than the odometer windows do. The difference is
  // taken over the odometer's own span, and the rest is coverage.
  crossCheck: {
    oursKm: 4000,
    truthKm: 4100,
    oursInTruthSpanKm: 3400,
    oursInTruthSpanWindows: 28,
    comparedSpan: {
      from: '2026-03-05T00:00:00.000Z',
      to: '2026-03-31T00:00:00.000Z',
    },
    differenceKm: -670,
    differenceSpanNote: 'Both sides of the difference cover the same span.',
    oursOutsideTruthKm: 600,
    oursOutsideTruthWindows: 12,
    oursOutsideTruthReason:
      'Distance our tiles measured in hours no odometer window covers — missing coverage, not disagreement.',
    verdict: null,
    verdictReason: 'No learned band on this surface.',
  },
  sap: {
    source: 'LANE_SAP_SHEET',
    lanes: [{ fromLabel: 'PUN', toLabel: 'DEL', sapKmValues: [950, 1020] }],
    laneCount: 1,
    lanesWithMultipleValues: 1,
  },
};

const clone = (o) => JSON.parse(JSON.stringify(o));

describe('every reading names its source and its window', () => {
  it('tags the distance tiles with the collection each number came from', () => {
    const d = distanceTiles(W);
    expect(d.ours.source).toBe('FLEETEDGE_INSIGHT_TILES');
    expect(d.truth.source).toBe('ODOMETER_WINDOW');
    expect(d.ours.sourceLabel).toBe('Telemetry tiles');
    expect(d.truth.sourceLabel).toBe('Odometer reconciliation');
  });

  it('states the window each side actually covers', () => {
    const d = distanceTiles(W);
    expect(d.ours.window.from).toBe('2026-03-01T00:00:00.000Z');
    expect(d.ours.windowLabel).toMatch(/1 Mar 2026/);
    expect(d.truth.windowLabel).toMatch(/31 Mar 2026/);
  });

  it('says "all data held" when no window was requested, rather than inventing one', () => {
    expect(windowLabel(null)).toBe('All data held for this truck');
    expect(windowLabel({ from: null, to: null })).toBe('All data held for this truck');
  });

  it('names the source on the km/L and SAP tiles too', () => {
    const k = kplTiles(W);
    expect(k.ours.sourceLabel).toBe('Telemetry tiles');
    expect(sapTiles(W).sourceLabel).toBe('BD contract sheet');
  });
});

describe('disagreements are shown, never averaged away', () => {
  it('keeps both distance numbers and reports the difference', () => {
    const d = distanceTiles(W);
    expect(d.ours.value).toBe(4000);
    expect(d.truth.value).toBe(4100);
    expect(d.disagrees).toBe(true);
  });

  it('takes the difference over the odometer span, never ours minus truth blind', () => {
    const d = distanceTiles(W);
    // ours.km - truth.odometerKm is 4000 - 4100 = -100, which compares ten more
    // days of ours against the odometer's own span and reads as disagreement
    // when it is really missing coverage. The server's split says -670.
    expect(d.ours.value - d.truth.value).toBe(-100);
    expect(d.oursInTruthSpanKm).toBe(3400);
    expect(d.differenceKm).toBe(-670);
  });

  it('reports the uncovered distance as coverage, in its own number and words', () => {
    const d = distanceTiles(W);
    expect(d.oursOutsideTruthKm).toBe(600);
    expect(d.coverageNote).toMatch(/coverage, not disagreement/i);
    // The two halves add back up to ours: nothing is lost or double-counted.
    expect(d.oursInTruthSpanKm + d.oursOutsideTruthKm).toBe(d.ours.value);
  });

  it('names the span the two sides were compared over', () => {
    const d = distanceTiles(W);
    expect(d.comparedWindow.from).toBe('2026-03-05T00:00:00.000Z');
    expect(d.comparedWindowLabel).toMatch(/5 Mar 2026/);
    expect(d.comparedWindowLabel).toMatch(/31 Mar 2026/);
  });

  it('does not collapse the pair into one reconciled figure', () => {
    const d = distanceTiles(W);
    expect(d).not.toHaveProperty('km');
    expect(d).not.toHaveProperty('reconciledKm');
  });

  it('carries no verdict — grading the gap needs a learned band', () => {
    const tiles = buildUsageTiles(W);
    expect(tiles.distance.verdict).toBeUndefined();
    expect(Object.keys(tiles.distance)).not.toContain('severity');
  });

  it('marks the pair as agreeing when the two numbers are identical', () => {
    const w = clone(W);
    w.crossCheck.oursInTruthSpanKm = 4100;
    w.crossCheck.oursOutsideTruthKm = w.ours.km - 4100;
    w.crossCheck.differenceKm = 0;
    expect(distanceTiles(w).differenceKm).toBe(0);
    expect(distanceTiles(w).disagrees).toBe(false);
  });

  it('reports no difference when only one side has data, instead of a number against nothing', () => {
    const w = clone(W);
    w.truth.odometerKm = null;
    const d = distanceTiles(w);
    expect(d.both).toBe(false);
    expect(d.differenceKm).toBeNull();
    expect(d.disagrees).toBe(false);
    expect(d.comparisonUnavailableBecause).toMatch(/odometer reconciliation/);
  });

  it('reports no difference when the server sent no cross-check to quote', () => {
    const d = distanceTiles({ ours: W.ours, truth: W.truth });
    expect(d.both).toBe(true);
    expect(d.differenceKm).toBeNull();
    expect(d.disagrees).toBe(false);
  });

  it('explains an entirely empty ledger rather than showing zeros', () => {
    const d = distanceTiles({});
    expect(d.ours.present).toBe(false);
    expect(d.truth.present).toBe(false);
    expect(d.comparisonUnavailableBecause).toMatch(/Neither/);
  });
});

describe('km/L', () => {
  it('passes through the ratio the server computed from the summed parts', () => {
    expect(kplTiles(W).ours.value).toBe(4);
    expect(kplTiles(W).ours.basis).toMatch(/Σkm ÷ ΣL/);
  });

  it('leaves the truth side null and shows the reason it has no value', () => {
    const k = kplTiles(W);
    expect(k.truth.value).toBeNull();
    expect(k.truth.present).toBe(false);
    expect(k.truth.reason).toMatch(/no litres/);
  });

  it('states on the tile that it is the only km/L on the page', () => {
    expect(kplTiles(W).singleSourceNote).toMatch(/only km\/L on this page/i);
  });

  it('gives the header readout a value only when ours can supply one', () => {
    expect(headerKpl(W).label).toBe('4.00 km/L');
    const w = clone(W);
    w.ours.kmPerL = null;
    expect(headerKpl(w)).toBeNull();
    expect(headerKpl({})).toBeNull();
  });
});

describe('SAP values are never averaged', () => {
  it('keeps every value a lane carries', () => {
    const s = sapTiles(W);
    expect(s.lanes[0].values).toEqual([950, 1020]);
    expect(s.lanes[0].multiple).toBe(true);
  });

  it('surfaces a multi-value lane as its own warning', () => {
    const s = sapTiles(W);
    expect(s.multiple).toHaveLength(1);
    expect(s.lanesWithMultipleValues).toBeUndefined();
  });

  it('does not mark a single-value lane as contested', () => {
    const s = sapTiles({
      sap: { lanes: [{ fromLabel: 'A', toLabel: 'B', sapKmValues: [800] }] },
    });
    expect(s.multiple).toHaveLength(0);
    expect(s.lanes[0].multiple).toBe(false);
  });

  it('says SAP km belongs to the lane, not to this truck', () => {
    expect(sapTiles(W).scopeNote).toMatch(/not this truck’s earnings/i);
  });

  it('reports no lanes as no lanes, without inventing a value', () => {
    const s = sapTiles({ sap: { lanes: [] } });
    expect(s.hasAny).toBe(false);
    expect(s.laneCount).toBe(0);
  });
});

describe('provider granularity is spelled out, never assumed hourly', () => {
  it('names iALERT daily reports as daily', () => {
    expect(granularityLabel(['IALERT'], 30)).toBe('One row per day (iALERT)');
  });

  it('names FleetEdge tiles as hourly', () => {
    expect(granularityLabel([], 40)).toBe('Hourly tiles');
  });

  it('names a mixed feed as mixed rather than picking one', () => {
    expect(granularityLabel(['IALERT'], 40)).toBe('One row per day (iALERT)');
    expect(granularityLabel(['FLEETEDGE', 'IALERT'], 40)).toBe('Hourly tiles and daily reports');
  });

  it('says so when nothing has arrived', () => {
    expect(granularityLabel([], 0)).toBe('no rows yet');
  });
});

describe('page assembly', () => {
  it('produces all three tiles from one ledger', () => {
    const t = buildUsageTiles(W);
    expect(t.distance).toBeTruthy();
    expect(t.kpl).toBeTruthy();
    expect(t.sap).toBeTruthy();
    expect(t.hasAnything).toBe(true);
  });

  it('reports an empty ledger as having nothing, not as zeros', () => {
    const t = buildUsageTiles({});
    expect(t.hasAnything).toBe(false);
    expect(t.header).toBeNull();
  });

  it('formats missing values as an em dash, never 0', () => {
    expect(formatKm(null)).toBe('—');
    expect(formatKpl(undefined)).toBe('—');
    expect(formatKm(0)).toBe('0 km');
  });

  it('falls back to the raw source key when it has no label', () => {
    expect(sourceLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
    expect(sourceLabel(null)).toBe('unknown source');
  });
});