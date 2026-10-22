import { describe, it, expect } from 'vitest';
import {
  blankReason,
  fleetCards,
  gapText,
  gateNote,
  rateText,
  sourceCell,
  vehicleRow,
  vehicleRows,
} from './mileageRollupView';

/** What GET /api/mileage-rollup returns for one truck. */
const truck = (over = {}) => ({
  registrationNumber: 'WB25V8040',
  ours: {
    source: 'TILE_FEED',
    km: 6000,
    coveredDays: 30,
    minCoveredDays: 20,
    kmPerDay: 200,
    basis: 'TILE_DISTANCE_SUM',
    samples: 240,
    from: '2026-09-22T18:30:00.000Z',
    to: '2026-10-21T18:30:00.000Z',
    providers: ['FLEETEDGE'],
  },
  truth: {
    source: 'ODO_WINDOWS',
    km: 6600,
    coveredDays: 28,
    minCoveredDays: 18,
    kmPerDay: 235.7,
    basis: 'ODO_WINDOW_ODO_KM',
    samples: 28,
    from: '2026-09-23T18:30:00.000Z',
    to: '2026-10-21T18:30:00.000Z',
  },
  gap: { kmPerDay: -35.7, pctOfTruth: -15.1 },
  only: null,
  ...over,
});

const learned = { ours: 20, truth: 18, source: 'STORED', learnedAt: '2026-10-22T03:05:00.000Z' };

describe('rateText', () => {
  it('prints a null rate as a dash, never as zero', () => {
    expect(rateText(null)).toBe('—');
    expect(rateText(undefined)).toBe('—');
    expect(rateText(NaN)).toBe('—');
    expect(rateText(0)).toBe('0.0'); // a measured 0 is still a measurement
  });
});

describe('sourceCell', () => {
  it('shows the rate and what it is standing on', () => {
    const cell = sourceCell(truck().ours, learned);
    expect(cell.state).toBe('ok');
    expect(cell.value).toBe('200.0');
    expect(cell.detail).toBe('6000.0 km over 30 measured days');
  });

  it('withholds below the gate and says how far short it is', () => {
    const cell = sourceCell({ kmPerDay: null, coveredDays: 9, minCoveredDays: 20, km: 900 }, learned);
    expect(cell.state).toBe('withheld');
    expect(cell.value).toBe('—');
    expect(cell.detail).toBe('9 of the 20 days this fleet typically covers');
  });

  it('says "no measurement" when the source never saw the truck', () => {
    const cell = sourceCell({ kmPerDay: null, coveredDays: 0, minCoveredDays: null, km: null }, learned);
    expect(cell.state).toBe('no-data');
    expect(cell.detail).toBe('no measurement in this window');
  });

  it('never fills the gap from the other source', () => {
    const block = truck({ truth: { kmPerDay: null, coveredDays: 0, minCoveredDays: 18, km: null } });
    const ours = sourceCell(block.ours, learned);
    const truth = sourceCell(block.truth, learned);
    expect(ours.value).toBe('200.0');
    expect(truth.value).toBe('—');
  });
});

describe('gapText', () => {
  it('is a difference, worded as one', () => {
    expect(gapText({ kmPerDay: -35.7, pctOfTruth: -15.1 })).toBe(
      '−35.7 km/day (−15.1% vs reconciled)',
    );
    expect(gapText({ kmPerDay: 12, pctOfTruth: 3 })).toBe('+12.0 km/day (+3.0% vs reconciled)');
    expect(gapText({ kmPerDay: 12, pctOfTruth: null })).toBe('+12.0 km/day');
  });

  it('is absent rather than computed when only one side has a rate', () => {
    expect(gapText(null)).toBeNull();
    expect(gapText({ kmPerDay: null, pctOfTruth: null })).toBeNull();
  });
});

describe('vehicleRow', () => {
  it('names the single source that has a rate instead of blending', () => {
    const row = vehicleRow(truck({ gap: null, only: 'TRUTH' }), learned);
    expect(row.gap).toBeNull();
    expect(row.only).toBe('TRUTH');
    expect(row.blankReason).toBeNull();
    expect(row.truth.value).toBe('235.7');
    expect(row.ours.value).toBe('200.0');
  });

  it('explains the blank when nothing cleared the gate', () => {
    const row = vehicleRow(
      truck({
        ours: { kmPerDay: null, coveredDays: 4, minCoveredDays: 20, km: 200 },
        truth: { kmPerDay: null, coveredDays: 0, minCoveredDays: null, km: null },
        gap: null,
        only: null,
      }),
      learned,
    );
    expect(row.blankReason).toBe(
      'Measured days are below the 20-day gate this fleet\'s own coverage produced.',
    );
  });

  it('is silent on the blank when one side did report', () => {
    expect(blankReason(truck({ gap: null, only: 'OURS' }), learned)).toBe(
      'Only the tile feed has enough history for this vehicle.',
    );
  });

  it('maps the whole list', () => {
    const rows = vehicleRows({ vehicles: [truck(), truck({ registrationNumber: 'ZZ00ZZ0001' })] });
    expect(rows.map((r) => r.key)).toEqual(['WB25V8040', 'ZZ00ZZ0001']);
    expect(vehicleRows(null)).toEqual([]);
  });
});

describe('fleetCards', () => {
  it('gives ours and truth a card each, and a card for the difference', () => {
    const cards = fleetCards({
      learned,
      fleet: {
        vehicles: 2,
        vehiclesWithOurs: 2,
        vehiclesWithTruth: 1,
        ours: { source: 'TILE_FEED', km: 12000, coveredDays: 60, kmPerDay: 200 },
        truth: { source: 'ODO_WINDOWS', km: 6600, coveredDays: 28, kmPerDay: 235.7 },
        gap: { kmPerDay: -35.7, pctOfTruth: -15.1 },
      },
    });
    expect(cards.map((c) => c.key)).toEqual(['ours', 'truth', 'gap', 'gate']);
    expect(cards[0].cell.value).toBe('200.0');
    expect(cards[1].cell.value).toBe('235.7');
    expect(cards[2].cell.value).toContain('km/day');
    expect(cards[3].cell.value).toBe('20 days');
  });

  it('does not invent a fleet figure from an empty read', () => {
    const cards = fleetCards({ learned: {}, fleet: null });
    expect(cards[0].cell.value).toBe('—');
    expect(cards[2].cell.value).toBe('—');
    expect(cards[3].cell.state).toBe('withheld');
  });
});

describe('gateNote', () => {
  it('says the gate is the fleet\'s own, not a number someone picked', () => {
    const note = gateNote(learned);
    expect(note).toContain('20 measured days on the tile feed');
    expect(note).toContain('18 on the reconciliation');
    expect(note).toContain('Re-learned nightly');
  });

  it('flags a gate derived from the window instead of the nightly stamp', () => {
    expect(gateNote({ ...learned, source: 'DERIVED' })).toContain('Derived from this window');
  });

  it('publishes nothing when the org has no learned history', () => {
    expect(gateNote({})).toContain('until this fleet has been measured');
  });
});