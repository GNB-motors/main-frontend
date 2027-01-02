import { describe, expect, it } from 'vitest';
import {
  belowAverageCell,
  gapCell,
  modelCell,
  modelComparisonExportColumns,
  modelComparisonExportRow,
  modelComparisonKpis,
  modelComparisonNote,
  recordedCell,
  runsCell,
  sendsSensorSide,
  sensorCell,
  truckRangeCell,
  trucksBelowAverage,
} from './modelComparisonReportModel';

const NOW = new Date('2027-01-02T12:00:00.000Z').getTime();

const truck = (plate, kmPerL) => ({ vehicleNumber: plate, avgMileage: kmPerL, recordCount: 2 });

const row = (over = {}) => ({
  key: 'MAKER#MODEL A#D1',
  model: 'Model A',
  manufacturer: 'MAKER',
  dutyBin: 1,
  duty: { medianKmPerCycle: 812.4 },
  bill: { kmPerL: 2.87, km: 3423, litres: 1191, cycles: 7 },
  ecu: { kmPerL: 2.79, km: 3320, litres: 1190 },
  billEcuGapPct: 2.9,
  avgMileage: 2.87,
  minMileage: 2.41,
  maxMileage: 3.13,
  totalDistanceKm: 3423,
  totalFuelL: 1191,
  recordCount: 7,
  vehicleCount: 3,
  rank: 1,
  rankedInGroup: 3,
  vehicles: [truck('XX00AA0001', 3.13), truck('XX00AA0002', 2.9), truck('XX00AA0003', 2.41)],
  ...over,
});

const legacyRow = () => {
  const { bill, ecu, billEcuGapPct, dutyBin, duty, rank, rankedInGroup, ...rest } = row();
  return rest;
};

describe('cells', () => {
  it('shows the sensor km/L first and the recorded one beside it, each with its own parts', () => {
    expect(sensorCell(row())).toMatchObject({ text: '2.79' });
    expect(sensorCell(row()).details[1]).toBe('3,320 km on 1,190 L');
    expect(recordedCell(row())).toMatchObject({ text: '2.87' });
    expect(recordedCell(row()).details[1]).toBe('3,423 km on 1,191 L');
  });

  it('is a dash when the sensors have no reading over the cycles', () => {
    const cell = sensorCell(row({ ecu: { kmPerL: null, km: 0, litres: 0 }, billEcuGapPct: null }));
    expect(cell).toMatchObject({ text: '—', missing: true });
    expect(gapCell(row({ billEcuGapPct: null })).missing).toBe(true);
  });

  it('shows the gap as it is and marks one past the platform’s 10% rule', () => {
    expect(gapCell(row())).toMatchObject({ text: '+2.9%', warn: false });
    const large = gapCell(row({ billEcuGapPct: 136.8 }));
    expect(large).toMatchObject({ text: '+136.8%', warn: true });
    expect(large.details.join(' ')).toMatch(/More than 10% apart/);
    expect(gapCell(row({ billEcuGapPct: -0.4 })).text).toBe('-0.4%');
  });

  it('names the kind of runs and never guesses one', () => {
    expect(runsCell(row())).toMatchObject({ text: 'Long runs' });
    expect(runsCell(row()).details[0]).toBe('Typically 812 km between full tanks.');
    expect(runsCell(row({ dutyBin: 0 })).text).toBe('Short runs');
    expect(runsCell(row({ dutyBin: null }))).toMatchObject({ text: '—', missing: true });
  });

  it('says how a model ranks, or the server’s reason it is not ranked', () => {
    expect(modelCell(row()).details).toEqual([
      'Maker: MAKER',
      'Ranked 1 of 3 models doing similar runs, on recorded km/L.',
    ]);
    const alone = row({ rank: null, compareNote: 'Alone in its duty group.' });
    expect(modelCell(alone).details).toContain('Alone in its duty group.');
  });

  it('shows one figure when the model has a single truck', () => {
    expect(truckRangeCell(row()).text).toBe('2.41 – 3.13');
    expect(truckRangeCell(row({ minMileage: 6.25, maxMileage: 6.25 })).text).toBe('6.25');
  });

  it('lists the trucks more than 5% under their model', () => {
    expect(trucksBelowAverage(row()).map((v) => v.vehicleNumber)).toEqual(['XX00AA0003']);
    const cell = belowAverageCell(row());
    expect(cell).toMatchObject({ text: '1', warn: true });
    expect(cell.details).toContain('XX00AA0003 · 2.41 km/L');
    expect(belowAverageCell(row({ vehicles: [truck('XX00AA0001', 2.87)] })).text).toBe('None');
  });
});

describe('modelComparisonKpis', () => {
  it('pools km and litres, sensor and recorded apart', () => {
    const rows = [
      row(),
      row({
        key: 'k2',
        model: 'Model B',
        bill: { kmPerL: 3.2, km: 1600, litres: 500, cycles: 4 },
        ecu: { kmPerL: null, km: 0, litres: 0 },
        avgMileage: 3.2,
        vehicleCount: 2,
        vehicles: [],
      }),
    ];
    const [sensor, recorded, models, below] = modelComparisonKpis(rows);
    expect(sensor).toMatchObject({ label: 'Sensor km/L', value: '2.79' });
    // (3423 + 1600) km ÷ (1191 + 500) L
    expect(recorded).toMatchObject({ value: '2.97', note: '11 cycles from bills' });
    expect(models).toMatchObject({ value: '2', note: '5 trucks' });
    expect(below).toMatchObject({ value: '1', tone: 'orange' });
  });

  it('is a dash, not 0, when no model has a sensor figure', () => {
    const [sensor] = modelComparisonKpis([row({ ecu: { kmPerL: null, km: 0, litres: 0 } })]);
    expect(sensor).toMatchObject({ value: '—', note: 'no sensor reading' });
  });

  it('drops the sensor tile for a server that sends bills only', () => {
    const rows = [legacyRow()];
    expect(sendsSensorSide(rows)).toBe(false);
    const kpis = modelComparisonKpis(rows);
    expect(kpis.map((k) => k.label)).toEqual([
      'Recorded km/L',
      'Models',
      'Cycles used',
      'Below average',
    ]);
    expect(kpis[0].value).toBe('2.87');
    expect(recordedCell(rows[0]).text).toBe('2.87');
  });

  it('is null with no model', () => {
    expect(modelComparisonKpis([])).toBeNull();
  });
});

describe('modelComparisonNote', () => {
  it('warns when the cycles are old and says what was left out', () => {
    const note = modelComparisonNote(
      {
        dataAsOf: '2026-12-21T06:30:00.000Z',
        excludedCycleCount: 3,
        belowMinVehicleCount: 2,
        minCycles: 2,
      },
      NOW,
    );
    expect(note.cycles.warn).toBe(true);
    expect(note.cycles.text).toMatch(/^Latest completed cycle: 21 Dec 2026 \(12 days ago\)\./);
    expect(note.leftOut).toEqual([
      '3 cycles with no distance or an impossible km/L left out.',
      '2 trucks with fewer than 2 usable cycles hidden.',
    ]);
  });

  it('says there is no cycle at all', () => {
    expect(modelComparisonNote({ dataAsOf: null }, NOW).cycles).toEqual({
      text: 'No completed full-tank cycle yet.',
      warn: true,
    });
    expect(modelComparisonNote(null, NOW)).toBeNull();
  });
});

describe('export', () => {
  it('carries the table’s values, blank where the table has a dash', () => {
    expect(modelComparisonExportRow(row({ dutyBin: null, billEcuGapPct: null }))).toMatchObject({
      model: 'Model A',
      runs: null,
      trucks: 3,
      cycles: 7,
      sensorKmPerL: 2.79,
      recordedKmPerL: 2.87,
      gapPct: null,
      lowestTruck: 2.41,
      highestTruck: 3.13,
      distanceKm: 3423,
      dieselL: 1191,
      belowAverage: 1,
    });
  });

  it('drops the sensor columns for a server that sends bills only', () => {
    const keys = (withSensor) => modelComparisonExportColumns(withSensor).map((c) => c.key);
    expect(keys(true)).toContain('sensorKmPerL');
    expect(keys(false)).not.toContain('sensorKmPerL');
    expect(keys(false)).not.toContain('gapPct');
    expect(keys(false)).toContain('recordedKmPerL');
  });
});
