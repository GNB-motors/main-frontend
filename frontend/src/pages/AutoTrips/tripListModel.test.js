import { describe, expect, it } from 'vitest';
import {
  allUnknown,
  actualTripCount,
  deliveredTripCount,
  destinationOf,
  isShortCompletedRun,
  median,
  loadsCells,
  minutesOnRoad,
  needReasons,
  placeQueue,
  shareText,
  shortDuration,
  titleCasePlace,
  typicalMileage,
  typicalRun,
} from './tripListModel';

describe('isShortCompletedRun', () => {
  it('flags a very short completed run, but not missing or partial data', () => {
    // 0 km on a trip that drove is not a short run: it was not measured.
    expect(
      isShortCompletedRun({ status: 'COMPLETE', km: { laden: 0 }, durations: { ladenMin: 900 } }),
    ).toBe(false);
    expect(
      isShortCompletedRun({ status: 'COMPLETE', km: { laden: 7 }, durations: { ladenMin: 900 } }),
    ).toBe(true);
    expect(isShortCompletedRun({ status: 'COMPLETE', km: {} })).toBe(false);
    expect(
      isShortCompletedRun({
        status: 'COMPLETE',
        km: { laden: 7 },
        durations: { ladenMin: 900 },
        kmPartial: true,
      }),
    ).toBe(false);
    expect(
      isShortCompletedRun({ status: 'COMPLETE', km: { laden: 7 }, durations: { ladenMin: 30 } }),
    ).toBe(false);
    expect(isShortCompletedRun({ status: 'OPEN', km: { laden: 0 } })).toBe(false);
  });
});

it('confirmation preserves delivered counts and rejected detections never enter actual totals', () => {
  expect(deliveredTripCount({ COMPLETE: 100, CONFIRMED: 0 })).toBe(100);
  expect(deliveredTripCount({ COMPLETE: 40, CONFIRMED: 60 })).toBe(100);
  const counts = {
    COMPLETE: 40,
    CONFIRMED: 20,
    OPEN: 20,
    NEEDS_REVIEW: 0,
    DISMISSED: 20,
    SUPERSEDED: 30,
    PLANNED: 50,
    DELIVERED: 60,
    reposition: 10,
  };
  expect(actualTripCount(counts)).toBe(80);
  expect(shareText(deliveredTripCount(counts), actualTripCount(counts))).toBe('75%');
  expect(actualTripCount({ DISMISSED: 20 })).toBe(0);
  expect(actualTripCount()).toBe(0);
});

describe('titleCasePlace', () => {
  it('title-cases a name written in capitals and keeps short codes', () => {
    expect(titleCasePlace('AMBUJA DHULAGOR')).toBe('Ambuja Dhulagor');
    expect(titleCasePlace('JK BUXAR')).toBe('JK Buxar');
    expect(titleCasePlace('DALMIA OCL')).toBe('Dalmia OCL');
    expect(titleCasePlace('AMBUJA PLANT SANKRAIL')).toBe('Ambuja Plant Sankrail');
  });

  it('leaves a name a person typed in mixed case alone', () => {
    expect(titleCasePlace('UltraTech Cement Hooghly Cement Plant')).toBe(
      'UltraTech Cement Hooghly Cement Plant',
    );
    expect(titleCasePlace(null)).toBe('');
  });
});

describe('destinationOf', () => {
  it('says a truck still out is on the way', () => {
    expect(destinationOf({ status: 'OPEN', drop: { source: 'UNKNOWN' } })).toMatchObject({
      text: 'on the way',
      state: 'moving',
    });
  });

  it('says plainly when no drop was found', () => {
    expect(
      destinationOf({
        status: 'NEEDS_REVIEW',
        flags: ['DROP_UNKNOWN'],
        drop: { source: 'UNKNOWN' },
      }),
    ).toMatchObject({ text: 'drop not found', state: 'missing' });
  });

  it('marks an inferred drop and keeps the original spelling for the tooltip', () => {
    expect(
      destinationOf({
        status: 'NEEDS_REVIEW',
        flags: ['DROP_INFERRED'],
        drop: { name: 'NIMPURA', source: 'INFERRED_TURNAROUND', arrivedAt: '2026-11-03T02:40:00Z' },
      }),
    ).toEqual({ text: 'Nimpura (inferred)', title: 'NIMPURA', state: 'guessed' });
  });

  it('asks for an answer when an inferred drop has no name', () => {
    expect(
      destinationOf({
        status: 'NEEDS_REVIEW',
        flags: ['DROP_INFERRED'],
        drop: { name: null, source: 'INFERRED_TURNAROUND', arrivedAt: '2026-11-03T02:40:00Z' },
      }),
    ).toEqual({ text: 'inferred, needs your answer', title: null, state: 'guessed' });
  });

  it('names a reached drop, or says it has no name', () => {
    const reached = {
      status: 'COMPLETE',
      drop: { name: 'NIMPURA', source: 'LABELLED_PLACE', arrivedAt: 'x' },
    };
    expect(destinationOf(reached)).toEqual({ text: 'Nimpura', title: 'NIMPURA', state: 'reached' });
    const unnamed = {
      status: 'COMPLETE',
      drop: { name: null, source: 'LABELLED_PLACE', arrivedAt: 'x' },
    };
    expect(destinationOf(unnamed)).toMatchObject({ text: 'unnamed drop place', state: 'unnamed' });
  });
});

describe('row numbers', () => {
  it('counts the time since an open trip left the plant', () => {
    const now = new Date('2026-11-04T12:00:00Z');
    expect(
      minutesOnRoad({ status: 'OPEN', pickup: { departedAt: '2026-11-04T10:30:00Z' } }, now),
    ).toBe(90);
    expect(minutesOnRoad({ status: 'COMPLETE', pickup: { departedAt: 'x' } }, now)).toBeNull();
  });

  it('keeps a duration short enough for a cell', () => {
    expect(shortDuration(45)).toBe('45 min');
    expect(shortDuration(181)).toBe('3 h 1 min');
    expect(shortDuration(14 * 60 + 22)).toBe('14 h');
    expect(shortDuration(3 * 24 * 60 + 5 * 60)).toBe('3 d 5 h');
    expect(shortDuration(null)).toBeNull();
  });

  it('only calls a column unknown when every row lacks it', () => {
    expect(allUnknown([{ a: null }, { a: 1 }], (r) => r.a)).toBe(false);
    expect(allUnknown([{ a: null }, {}], (r) => r.a ?? null)).toBe(true);
    expect(allUnknown([], (r) => r.a)).toBe(false);
  });
});

describe('KPI strip', () => {
  it('takes the median, odd or even', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it('measures the typical run on the odometer first, then the GPS path', () => {
    const rows = [100, 110, 120, 130, 140].map((km, i) => ({
      km: i === 0 ? { laden: 999, ladenOdo: km } : { laden: km },
      durations: { ladenMin: km * 2 },
    }));
    expect(typicalRun(rows)).toEqual({ km: 120, min: 240, sample: 5, measured: 5 });
  });

  it('refuses a typical run from too few trips', () => {
    expect(typicalRun([{ km: { laden: 50 } }]).km).toBeNull();
  });

  it('measures loaded mileage as loaded km over the fuel burned on that run', () => {
    const laden = (fuelL, fuelBasis = 'AVAILABLE') => ({
      roleEconomics: { laden: { fuelL, fuelBasis } },
    });
    const rows = [
      { km: { laden: 100 }, ...laden(40) }, // 2.5
      { km: { laden: 120 }, ...laden(40) }, // 3
      { km: { laden: 90 }, ...laden(45) }, // 2
      { km: { laden: 150 }, fuelLadenL: 50 }, // 3, an older row
      { km: { laden: 140 }, ...laden(50) }, // 2.8
      { km: { laden: 200 }, ...laden(20, 'PARTIAL') }, // part of the fuel missing: left out
      { km: { laden: 4 }, ...laden(0.3) }, // too short to read: left out
      { km: { laden: 80 } }, // no fuel reading
    ];
    expect(typicalMileage(rows)).toEqual({ kmpl: 2.8, sample: 8, measured: 5 });
  });

  it('refuses a loaded mileage from too few fuel readings', () => {
    expect(typicalMileage([{ km: { laden: 100 }, fuelLadenL: 40 }]).kmpl).toBeNull();
  });

  it('writes a share, never 0% for a non-zero part', () => {
    expect(shareText(585, 2935)).toBe('20%');
    expect(shareText(1, 2935)).toBe('<1%');
    expect(shareText(5, 0)).toBeNull();
  });
});

describe('needs your answer', () => {
  it('counts each waiting trip once, under its first reason', () => {
    const reasons = needReasons([
      { flags: ['DROP_UNKNOWN'] },
      { flags: ['DROP_UNKNOWN', 'GPS_GAP'] },
      { flags: ['DROP_INFERRED'] },
      { flags: ['SHORT_HAUL'] },
    ]);
    expect(reasons.map((r) => [r.key, r.count])).toEqual([
      ['DROP_UNKNOWN', 2],
      ['DROP_INFERRED', 1],
      ['OTHER', 1],
    ]);
  });

  it('adds up what naming the waiting places settles', () => {
    const queue = placeQueue([{ tripsAffected: 2 }, { tripsAffected: 8 }, { tripsAffected: 5 }], 2);
    expect(queue).toEqual({ places: 3, trips: 15, top: 2, topTrips: 13 });
  });
});

describe('destinationOf for a trip that stayed open', () => {
  it('calls a stale trip stale, not on its way', () => {
    const trip = { status: 'OPEN', flags: ['STALE_OPEN'], drop: { source: 'UNKNOWN' } };
    expect(destinationOf(trip)).toEqual({
      text: 'stale, no drop yet',
      title: null,
      state: 'missing',
    });
  });

  it('keeps saying “on the way” for a trip that is still running', () => {
    expect(destinationOf({ status: 'OPEN', flags: [] }).text).toBe('on the way');
  });
});

describe('destinationOf for a multi-drop loaded run', () => {
  it('uses the final drop as the destination of a multi-drop loaded run', () => {
    expect(
      destinationOf({
        status: 'COMPLETE',
        drop: { name: 'PATNA', source: 'LABELLED_PLACE' },
        extraDrops: [{ name: 'NIYAJIPUR' }, { name: 'MASHWRHI' }],
      }),
    ).toMatchObject({
      text: 'Mashwrhi',
      title: 'MASHWRHI',
      state: 'reached',
    });
  });

  it('uses the main drop, not a later stop, when the detector picked one (autotrip-3)', () => {
    expect(
      destinationOf({
        algoVersion: 'autotrip-3',
        status: 'COMPLETE',
        drop: { name: 'PATNA', source: 'LABELLED_PLACE' },
        extraDrops: [{ name: 'NIYAJIPUR' }, { name: 'MASHWRHI' }],
      }),
    ).toMatchObject({ text: 'Patna', state: 'reached' });
  });

  it('still says a picked main drop was inferred when later stops exist', () => {
    expect(
      destinationOf({
        algoVersion: 'autotrip-3',
        status: 'NEEDS_REVIEW',
        flags: ['DROP_INFERRED'],
        drop: { name: 'PATNA' },
        extraDrops: [{ name: 'NIYAJIPUR' }],
      }),
    ).toMatchObject({ text: 'Patna (inferred)', state: 'guessed' });
  });

  it('keeps an unnamed final drop unnamed instead of substituting the first stop', () => {
    expect(
      destinationOf({ status: 'COMPLETE', drop: { name: 'PATNA' }, extraDrops: [{ name: null }] }),
    ).toMatchObject({ state: 'unnamed' });
  });
});

describe('destinationOf — the backend label for a place with no name', () => {
  const LABEL = 'Unmarked, near Bhadutala (1.0 km), Medinipur, Paschim Medinipur, West Bengal';

  it('spec 1: a drop with only a label shows the label', () => {
    expect(
      destinationOf({
        status: 'COMPLETE',
        drop: { label: LABEL, source: 'LABELLED_PLACE', arrivedAt: '2026-11-03T02:40:00Z' },
      }),
    ).toEqual({ text: LABEL, title: LABEL, state: 'reached' });
  });

  it('spec 1: a real name beats the label', () => {
    expect(
      destinationOf({
        status: 'COMPLETE',
        drop: {
          name: 'NIMPURA',
          label: LABEL,
          source: 'LABELLED_PLACE',
          arrivedAt: '2026-11-03T02:40:00Z',
        },
      }),
    ).toEqual({ text: 'Nimpura', title: 'NIMPURA', state: 'reached' });
  });

  it('spec 1: the label beats the area name', () => {
    expect(
      destinationOf({
        status: 'COMPLETE',
        drop: {
          label: LABEL,
          areaName: 'Medinipur',
          source: 'LABELLED_PLACE',
          arrivedAt: '2026-11-03T02:40:00Z',
        },
      }),
    ).toEqual({ text: LABEL, title: LABEL, state: 'reached' });
  });

  it('spec 1: an inferred drop with only a label says the drop is inferred', () => {
    expect(
      destinationOf({
        status: 'NEEDS_REVIEW',
        drop: { label: LABEL, source: 'INFERRED_TURNAROUND', arrivedAt: '2026-11-03T02:40:00Z' },
      }),
    ).toEqual({ text: `${LABEL} (inferred)`, title: LABEL, state: 'guessed' });
  });

  it('spec 1: a drop with no name, label or area is still an unnamed drop place', () => {
    expect(
      destinationOf({
        status: 'COMPLETE',
        drop: { source: 'LABELLED_PLACE', arrivedAt: '2026-11-03T02:40:00Z' },
      }),
    ).toEqual({ text: 'unnamed drop place', title: null, state: 'unnamed' });
  });
});

it('load columns: no summary or no loads reads — with the reason, never 0', () => {
  const none = loadsCells({ _id: 't1' });
  expect(none.tonnes.text).toBe('—');
  expect(none.freight.text).toBe('—');
  expect(none.margin.why).toBe('Loads not known for this trip');
  expect(none.count).toBeNull();
  const zero = loadsCells({ loads: { count: 0, tonnes: 0 } });
  expect(zero.tonnes.text).toBe('—');
  expect(zero.margin.why).toMatch(/No loads recorded/);
});

it('load columns: an unknown count is never read as "no loads"', () => {
  const cells = loadsCells({
    loads: { count: null, tonnes: 24, freight: { value: null, basis: 'UNKNOWN' } },
  });
  expect(cells.count).toBeNull();
  expect(cells.tonnes).toMatchObject({ text: '24 t', note: null });
  expect(cells.freight.text).toBe('—');
  expect(cells.freight.why).not.toMatch(/No loads/);
  expect(loadsCells({ loads: {} }).tonnes.why).not.toMatch(/No loads/);
});

it('load columns: tonnes, papers and an estimated margin read as measured', () => {
  const cells = loadsCells({
    loads: {
      count: 2,
      tonnes: 48.25,
      freight: { value: 60000, basis: 'ACTUAL' },
      missingDocs: 1,
      margin: { value: 12000, basis: 'ESTIMATED', source: 'fuel from km ÷ km/L' },
    },
  });
  expect(cells.tonnes.text).toBe('48.3 t');
  expect(cells.tonnes.note).toBe('2 loads');
  expect(cells.freight.text).toBe('₹60,000');
  expect(cells.freight.estimated).toBe(false);
  expect(cells.missingDocs).toMatchObject({ text: '1 missing', tone: 'warn' });
  expect(cells.margin.estimated).toBe(true);
  expect(cells.margin.note).toBe('Estimated');
});

it('load columns: an unknown margin names what is missing and no papers missing reads None', () => {
  const cells = loadsCells({
    loads: {
      count: 1,
      tonnes: null,
      missingDocs: 0,
      margin: { value: null, basis: 'UNKNOWN', missing: ['revenue'] },
    },
  });
  expect(cells.margin).toMatchObject({ text: '—', unknown: true, why: 'Missing: revenue' });
  expect(cells.missingDocs).toMatchObject({ text: 'None', tone: 'ok' });
  expect(cells.tonnes.why).toMatch(/Tonnes not recorded/);
});
