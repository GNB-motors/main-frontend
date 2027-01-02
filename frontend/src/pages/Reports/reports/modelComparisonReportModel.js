import { reportDataAge } from '../../../lib/reportFreshness';
import { formatDateIST } from '../../../utils/dateUtils';
import { formatNum } from '../../../utils/formatters';
import { getVariancePercent } from '../../MileageTracking/modelComparisonLogic';
import { enT } from '../copy';
import { daysAgoText } from './reportWords';

/**
 * Pure model of the Model Comparison report: the KPI strip, the one-line note
 * and the text of every table cell, from GET /api/mileage/model-comparison.
 *
 * Each model has two km/L figures over the same runs: what the trucks' sensors
 * measured and what the fuel bills record. They are shown side by side with
 * the gap between them and are never averaged. A figure with no reading is a
 * dash whose tooltip says why, never 0.
 *
 * Every function that returns words takes `t` (the report's useCopy words) as
 * its last argument and falls back to English, which is what a downloaded
 * sheet and the unit tests read.
 */

const DASH = '—';
/** A truck this far under its model's recorded average is worth a look. */
const BELOW_AVERAGE_PCT = -5;
/** The platform's own rule for a recorded km/L that disagrees with the sensors (cycle mileage flag). */
const LARGE_GAP_PCT = 10;
const SHOWN_PLATES = 6;

const known = (v) => typeof v === 'number' && Number.isFinite(v);
const kmpl = (v) => v.toFixed(2);
/** "3 trucks": the count grouped the Indian way, in the `…One`/`…Many` wording. */
const count = (t, key, n, vars) =>
  t(`${key}${n === 1 ? 'One' : 'Many'}`, { n: formatNum(n), ...vars });
const lines = (...items) => items.filter(Boolean);
const missing = (...why) => ({ text: DASH, missing: true, details: lines(...why) });
const ratio = (km, litres) => (known(km) && known(litres) && litres > 0 ? km / litres : null);
const sum = (rows, pick) =>
  rows.reduce((total, row) => total + (known(pick(row)) ? pick(row) : 0), 0);

/** A server that sends the sensor side of each model (older ones send bills only). */
export const sendsSensorSide = (rows) => (rows || []).some((row) => row && 'ecu' in row);

export const recordedKmPerL = (row) => row.bill?.kmPerL ?? row.avgMileage ?? null;
export const sensorKmPerL = (row) => row.ecu?.kmPerL ?? null;
const recordedKm = (row) => row.bill?.km ?? row.totalDistanceKm ?? null;
const recordedLitres = (row) => row.bill?.litres ?? row.totalFuelL ?? null;
const cyclesOf = (row) => row.bill?.cycles ?? row.recordCount ?? 0;

/** The trucks more than 5% under their model's recorded km/L, lowest first. */
export function trucksBelowAverage(row) {
  const average = recordedKmPerL(row);
  if (!known(average)) return [];
  return (row.vehicles || [])
    .filter(
      (v) => known(v.avgMileage) && getVariancePercent(v.avgMileage, average) < BELOW_AVERAGE_PCT,
    )
    .sort((a, b) => a.avgMileage - b.avgMileage);
}

function rankLine(row, t) {
  if (known(row.rank)) {
    return t('mdlRanked', {
      rank: row.rank,
      models: count(t, 'model', row.rankedInGroup || row.rank),
    });
  }
  // Why a row is not ranked is the server's to say; its wording is plain.
  return row.compareNote || null;
}

export function modelCell(row, t = enT) {
  return {
    text: row.model || t('mdlUnknown'),
    details: lines(
      row.manufacturer ? t('mdlMaker', { name: row.manufacturer }) : null,
      rankLine(row, t),
    ),
  };
}

const RUNS = { 0: 'mdlRunsShort', 1: 'mdlRunsLong' };

export function runsCell(row, t = enT) {
  const label = RUNS[row.dutyBin];
  if (!label) return missing(t('mdlRunsUnknown'));
  const typical = row.duty?.medianKmPerCycle;
  return {
    text: t(label),
    details: lines(
      known(typical) ? t('mdlTypically', { km: formatNum(Math.round(typical)) }) : null,
      t('mdlSameRuns'),
    ),
  };
}

const kmOnLitres = (km, litres, t) =>
  known(km) && known(litres)
    ? t('mdlKmOnL', { km: formatNum(Math.round(km)), litres: formatNum(Math.round(litres)) })
    : null;

export function sensorCell(row, t = enT) {
  const value = sensorKmPerL(row);
  if (!known(value)) return missing(t('mdlNoSensor'));
  return {
    text: kmpl(value),
    details: lines(t('mdlSensorHow'), kmOnLitres(row.ecu?.km, row.ecu?.litres, t)),
  };
}

export function recordedCell(row, t = enT) {
  const value = recordedKmPerL(row);
  if (!known(value)) return missing(t('mdlNoCycle'));
  return {
    text: kmpl(value),
    details: lines(t('mdlRecordedHow'), kmOnLitres(recordedKm(row), recordedLitres(row), t)),
  };
}

export function gapCell(row, t = enT) {
  const gap = row.billEcuGapPct;
  if (!known(gap)) return missing(t('mdlGapNeeds'));
  const large = Math.abs(gap) > LARGE_GAP_PCT;
  return {
    text: `${gap > 0 ? '+' : ''}${gap.toFixed(1)}%`,
    warn: large,
    details: lines(
      gap > 0 ? t('mdlGapMore') : gap < 0 ? t('mdlGapFewer') : t('mdlGapAgree'),
      large ? t('mdlGapLarge', { pct: LARGE_GAP_PCT }) : null,
      t('mdlGapAsIs'),
    ),
  };
}

export function truckRangeCell(row, t = enT) {
  const { minMileage: low, maxMileage: high } = row;
  if (!known(low) || !known(high)) return missing(t('mdlNoTruckCycle'));
  return {
    text: low === high ? kmpl(low) : `${kmpl(low)} – ${kmpl(high)}`,
    details: [low === high ? t('mdlOneTruck') : t('mdlRangeHow')],
  };
}

export function distanceCell(row, t = enT) {
  const km = recordedKm(row);
  if (!known(km)) return missing(t('mdlNoCompleted'));
  return { text: formatNum(Math.round(km)), details: [t('mdlDistanceHow')] };
}

export function dieselCell(row, t = enT) {
  const fuel = recordedLitres(row);
  if (!known(fuel)) return missing(t('mdlNoCompleted'));
  return { text: formatNum(Math.round(fuel)), details: [t('mdlDieselHow')] };
}

export function belowAverageCell(row, t = enT) {
  if (!known(recordedKmPerL(row))) return missing(t('mdlBelowNeeds'));
  const trucks = trucksBelowAverage(row);
  if (!trucks.length) {
    return { text: t('mdlNone'), muted: true, details: [t('mdlNoneWhy')] };
  }
  const shown = trucks
    .slice(0, SHOWN_PLATES)
    .map((v) => `${v.vehicleNumber} · ${kmpl(v.avgMileage)} km/L`);
  return {
    text: formatNum(trucks.length),
    warn: true,
    details: lines(
      t('mdlBelowList'),
      ...shown,
      trucks.length > SHOWN_PLATES ? t('mdlMore', { n: trucks.length - SHOWN_PLATES }) : null,
    ),
  };
}

export function modelComparisonKpis(rows, t = enT) {
  if (!rows || !rows.length) return null;
  const withSensor = sendsSensorSide(rows);
  const recorded = ratio(sum(rows, recordedKm), sum(rows, recordedLitres));
  const sensor = ratio(
    sum(rows, (row) => row.ecu?.km),
    sum(rows, (row) => row.ecu?.litres),
  );
  const cycles = sum(rows, cyclesOf);
  const trucks = sum(rows, (row) => row.vehicleCount);
  const below = rows.reduce((total, row) => total + trucksBelowAverage(row).length, 0);

  const recordedKpi = {
    key: 'recorded',
    label: t('colRecordedKmpl'),
    value: known(recorded) ? kmpl(recorded) : DASH,
    note: t('mdlKpiFromBills', { cycles: count(t, 'cycle', cycles) }),
    hint: t('mdlKpiRecordedHint'),
  };
  const modelsKpi = {
    key: 'models',
    label: t('mdlKpiModels'),
    value: formatNum(rows.length),
    note: count(t, 'truck', trucks),
    hint: t('mdlKpiModelsHint'),
  };
  const belowKpi = {
    key: 'below',
    label: t('mdlColBelow'),
    value: formatNum(below),
    tone: below ? 'orange' : undefined,
    note: t('mdlKpiBelowNote'),
    hint: t('mdlKpiBelowHint'),
  };
  if (!withSensor) {
    return [
      recordedKpi,
      modelsKpi,
      {
        key: 'cycles',
        label: t('mdlKpiCyclesUsed'),
        value: formatNum(cycles),
        note: t('mdlKpiCompletedCycles'),
        hint: t('mdlKpiCyclesHint'),
      },
      belowKpi,
    ];
  }
  return [
    {
      key: 'sensor',
      label: t('colSensorKmpl'),
      value: known(sensor) ? kmpl(sensor) : DASH,
      note: known(sensor) ? t('mdlKpiSameRuns') : t('mdlKpiNoSensor'),
      hint: t('mdlKpiSensorHint'),
    },
    recordedKpi,
    modelsKpi,
    belowKpi,
  ];
}

/**
 * The note under the filters: how fresh the cycles are and what was left out.
 * @returns {{ cycles: { text: string, warn: boolean }, leftOut: string[] }|null}
 */
export function modelComparisonNote(meta, now = Date.now(), t = enT) {
  if (!meta) return null;
  const age = reportDataAge(meta.dataAsOf, now);
  const stale = age.level === 'stale';
  const cycles =
    age.level === 'none'
      ? { text: t('mdlNoteNone'), warn: true }
      : {
          text: [
            t('mdlNoteLatest', {
              date: formatDateIST(meta.dataAsOf),
              ago: daysAgoText(age.days, t),
            }),
            stale ? t('mdlNoteStale') : null,
          ]
            .filter(Boolean)
            .join(' '),
          warn: stale,
        };
  const leftOut = [];
  if (meta.excludedCycleCount) {
    leftOut.push(count(t, 'mdlLeftOut', meta.excludedCycleCount));
  }
  if (meta.belowMinVehicleCount) {
    leftOut.push(count(t, 'mdlHidden', meta.belowMinVehicleCount, { min: meta.minCycles }));
  }
  return { cycles, leftOut };
}

const SENSOR_EXPORT_KEYS = new Set(['runs', 'sensorKmPerL', 'gapPct']);

const EXPORT_COLUMNS = [
  { key: 'model', label: 'Model' },
  { key: 'runs', label: 'Runs' },
  { key: 'trucks', label: 'Trucks', type: 'number' },
  { key: 'cycles', label: 'Cycles', type: 'number' },
  { key: 'sensorKmPerL', label: 'Sensor km/L', type: 'number' },
  { key: 'recordedKmPerL', label: 'Recorded km/L', type: 'number' },
  { key: 'gapPct', label: 'Recorded vs sensor (%)', type: 'number' },
  { key: 'lowestTruck', label: 'Lowest truck (km/L)', type: 'number' },
  { key: 'highestTruck', label: 'Highest truck (km/L)', type: 'number' },
  { key: 'distanceKm', label: 'Distance (km)', type: 'number' },
  { key: 'dieselL', label: 'Diesel (L)', type: 'number' },
  { key: 'belowAverage', label: 'Trucks below average', type: 'number' },
];

/** The sheet's columns; the sensor ones only when the server sends that side. */
export const modelComparisonExportColumns = (withSensor) =>
  withSensor ? EXPORT_COLUMNS : EXPORT_COLUMNS.filter((c) => !SENSOR_EXPORT_KEYS.has(c.key));

/**
 * One model as the sheet shows it: the table's values, blank where the table
 * has a dash. A sheet is English.
 */
export function modelComparisonExportRow(row) {
  return {
    model: row.model || enT('mdlUnknown'),
    runs: RUNS[row.dutyBin] ? enT(RUNS[row.dutyBin]) : null,
    trucks: row.vehicleCount ?? null,
    cycles: cyclesOf(row),
    sensorKmPerL: sensorKmPerL(row),
    recordedKmPerL: recordedKmPerL(row),
    gapPct: row.billEcuGapPct ?? null,
    lowestTruck: row.minMileage ?? null,
    highestTruck: row.maxMileage ?? null,
    distanceKm: recordedKm(row),
    dieselL: recordedLitres(row),
    belowAverage: known(recordedKmPerL(row)) ? trucksBelowAverage(row).length : null,
  };
}
