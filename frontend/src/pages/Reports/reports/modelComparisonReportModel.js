import { daysAgoLabel, reportDataAge } from '../../../lib/reportFreshness';
import { formatDateIST } from '../../../utils/dateUtils';
import { formatNum } from '../../../utils/formatters';
import { getVariancePercent } from '../../MileageTracking/modelComparisonLogic';

/**
 * Pure model of the Model Comparison report: the KPI strip, the one-line note
 * and the text of every table cell, from GET /api/mileage/model-comparison.
 *
 * Each model has two km/L figures over the same runs: what the trucks' sensors
 * measured and what the fuel bills record. They are shown side by side with
 * the gap between them and are never averaged. A figure with no reading is a
 * dash whose tooltip says why, never 0.
 */

const DASH = '—';
/** A truck this far under its model's recorded average is worth a look. */
const BELOW_AVERAGE_PCT = -5;
/** The platform's own rule for a recorded km/L that disagrees with the sensors (cycle mileage flag). */
const LARGE_GAP_PCT = 10;
const SHOWN_PLATES = 6;

const known = (v) => typeof v === 'number' && Number.isFinite(v);
const kmpl = (v) => v.toFixed(2);
const counted = (n, single, many) => `${formatNum(n)} ${n === 1 ? single : many}`;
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

function rankLine(row) {
  if (known(row.rank)) {
    return `Ranked ${row.rank} of ${counted(row.rankedInGroup || row.rank, 'model', 'models')} doing similar runs, on recorded km/L.`;
  }
  // Why a row is not ranked is the server's to say; its wording is plain.
  return row.compareNote || null;
}

export function modelCell(row) {
  return {
    text: row.model || 'Unknown',
    details: lines(row.manufacturer ? `Maker: ${row.manufacturer}` : null, rankLine(row)),
  };
}

const RUNS = { 0: 'Short runs', 1: 'Long runs' };

export function runsCell(row) {
  const label = RUNS[row.dutyBin];
  if (!label) return missing('Too few cycles to tell what kind of runs these trucks do.');
  const typical = row.duty?.medianKmPerCycle;
  return {
    text: label,
    details: lines(
      known(typical) ? `Typically ${formatNum(Math.round(typical))} km between full tanks.` : null,
      'Models are compared only with others doing the same kind of runs.',
    ),
  };
}

export function sensorCell(row) {
  const value = sensorKmPerL(row);
  if (!known(value)) return missing('No sensor reading over these trucks’ cycles.');
  return {
    text: kmpl(value),
    details: lines(
      'From the trucks’ own distance and fuel sensors, over the same runs as the bills.',
      known(row.ecu?.km) && known(row.ecu?.litres)
        ? `${formatNum(Math.round(row.ecu.km))} km on ${formatNum(Math.round(row.ecu.litres))} L`
        : null,
    ),
  };
}

export function recordedCell(row) {
  const value = recordedKmPerL(row);
  if (!known(value)) return missing('No usable full-tank cycle in these dates.');
  const km = recordedKm(row);
  const fuel = recordedLitres(row);
  return {
    text: kmpl(value),
    details: lines(
      'Total km ÷ total litres of completed full-tank cycles, from the fuel bills.',
      known(km) && known(fuel)
        ? `${formatNum(Math.round(km))} km on ${formatNum(Math.round(fuel))} L`
        : null,
    ),
  };
}

export function gapCell(row) {
  const gap = row.billEcuGapPct;
  if (!known(gap)) return missing('Needs both a sensor and a recorded km/L.');
  const large = Math.abs(gap) > LARGE_GAP_PCT;
  return {
    text: `${gap > 0 ? '+' : ''}${gap.toFixed(1)}%`,
    warn: large,
    details: lines(
      gap > 0
        ? 'The bills show more km per litre than the sensors measured.'
        : gap < 0
          ? 'The bills show fewer km per litre than the sensors measured.'
          : 'The bills and the sensors agree.',
      large
        ? `More than ${LARGE_GAP_PCT}% apart: check the odometer and litres on these trucks’ bills.`
        : null,
      'Shown as it is: neither figure is adjusted to the other.',
    ),
  };
}

export function truckRangeCell(row) {
  const { minMileage: low, maxMileage: high } = row;
  if (!known(low) || !known(high)) return missing('No truck of this model has a usable cycle.');
  return {
    text: low === high ? kmpl(low) : `${kmpl(low)} – ${kmpl(high)}`,
    details: [
      low === high
        ? 'One truck, so there is no spread to show.'
        : 'Recorded km/L of the lowest and the highest truck of this model.',
    ],
  };
}

export function distanceCell(row) {
  const km = recordedKm(row);
  if (!known(km)) return missing('No completed cycle in these dates.');
  return { text: formatNum(Math.round(km)), details: ['Distance over the completed cycles.'] };
}

export function dieselCell(row) {
  const fuel = recordedLitres(row);
  if (!known(fuel)) return missing('No completed cycle in these dates.');
  return { text: formatNum(Math.round(fuel)), details: ['Diesel on the bills of those cycles.'] };
}

export function belowAverageCell(row) {
  if (!known(recordedKmPerL(row))) return missing('No recorded km/L to compare the trucks with.');
  const trucks = trucksBelowAverage(row);
  if (!trucks.length) {
    return {
      text: 'None',
      muted: true,
      details: ['No truck is more than 5% under this model’s recorded km/L.'],
    };
  }
  const shown = trucks
    .slice(0, SHOWN_PLATES)
    .map((v) => `${v.vehicleNumber} · ${kmpl(v.avgMileage)} km/L`);
  return {
    text: formatNum(trucks.length),
    warn: true,
    details: lines(
      'More than 5% under this model’s recorded km/L:',
      ...shown,
      trucks.length > SHOWN_PLATES ? `+${trucks.length - SHOWN_PLATES} more` : null,
    ),
  };
}

export function modelComparisonKpis(rows) {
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
    label: 'Recorded km/L',
    value: known(recorded) ? kmpl(recorded) : DASH,
    note: `${counted(cycles, 'cycle', 'cycles')} from bills`,
    hint: 'Total km ÷ total litres of every completed full-tank cycle in these dates, from the fuel bills.',
  };
  const modelsKpi = {
    key: 'models',
    label: 'Models',
    value: formatNum(rows.length),
    note: counted(trucks, 'truck', 'trucks'),
    hint: 'Models with at least one usable full-tank cycle in these dates. The same model on short and on long runs is two rows.',
  };
  const belowKpi = {
    key: 'below',
    label: 'Below average',
    value: formatNum(below),
    tone: below ? 'orange' : undefined,
    note: 'trucks 5%+ under model',
    hint: 'Trucks whose recorded km/L is more than 5% under the recorded km/L of their own model.',
  };
  if (!withSensor) {
    return [
      recordedKpi,
      modelsKpi,
      {
        key: 'cycles',
        label: 'Cycles used',
        value: formatNum(cycles),
        note: 'completed full-tank cycles',
        hint: 'Completed full-tank cycles the averages are built from.',
      },
      belowKpi,
    ];
  }
  return [
    {
      key: 'sensor',
      label: 'Sensor km/L',
      value: known(sensor) ? kmpl(sensor) : DASH,
      note: known(sensor) ? 'same runs as the bills' : 'no sensor reading',
      hint: 'Total sensor km ÷ total sensor litres, counted only inside each truck’s own full-tank cycles so both figures cover the same driving.',
    },
    recordedKpi,
    modelsKpi,
    belowKpi,
  ];
}

const plural = (n, word) => `${formatNum(n)} ${word}${n === 1 ? '' : 's'}`;

/**
 * The note under the filters: how fresh the cycles are and what was left out.
 * @returns {{ cycles: { text: string, warn: boolean }, leftOut: string[] }|null}
 */
export function modelComparisonNote(meta, now = Date.now()) {
  if (!meta) return null;
  const age = reportDataAge(meta.dataAsOf, now);
  const stale = age.level === 'stale';
  const cycles =
    age.level === 'none'
      ? { text: 'No completed full-tank cycle yet.', warn: true }
      : {
          text: `Latest completed cycle: ${formatDateIST(meta.dataAsOf)} (${daysAgoLabel(age.days)}).${
            stale ? ' A cycle completes only when the next full-tank bill is logged.' : ''
          }`,
          warn: stale,
        };
  const leftOut = [];
  if (meta.excludedCycleCount) {
    leftOut.push(
      `${plural(meta.excludedCycleCount, 'cycle')} with no distance or an impossible km/L left out.`,
    );
  }
  if (meta.belowMinVehicleCount) {
    leftOut.push(
      `${plural(meta.belowMinVehicleCount, 'truck')} with fewer than ${meta.minCycles} usable cycles hidden.`,
    );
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

/** One model as the sheet shows it: the table's values, blank where the table has a dash. */
export function modelComparisonExportRow(row) {
  return {
    model: row.model || 'Unknown',
    runs: RUNS[row.dutyBin] || null,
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
