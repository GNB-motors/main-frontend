/**
 * Vehicle Report, sensor first.
 *
 * Each truck's distance, diesel burned and km/L are what its own sensors
 * measured. Fuel bills sit beside them in their own columns and are only ever
 * compared with the sensors, never added to them or used to fill a gap. A
 * reading the sensors did not send is a dash with its reason, never 0.
 *
 * Pure: unit tests live next to it.
 */

import { formatINR, formatKm, formatLitres, formatNum } from '../../../utils/formatters';
import { cycleNote } from './fleetReportUtils';

/** Rows per page: one-line rows, so a screen holds many more than the old 10. */
export const VEHICLE_REPORT_PAGE_SIZE = 25;

/** The quick range the report opens on: the sensor columns need a period. */
export const VEHICLE_REPORT_DEFAULT_DATES = '30DAYS';

/** True when the server answered with sensor columns for this period. */
export const sensorAnswered = (meta) => Boolean(meta?.sensor?.available);

/**
 * Why the sensor columns are missing, in the owner's words, or null when they
 * are there (or the server is one that does not send them yet).
 */
export function sensorGapNotice(meta) {
  const sensor = meta?.sensor;
  if (!sensor || sensor.available) return null;
  const maxDays = sensor.maxDays || 92;
  switch (sensor.reason) {
    case 'PERIOD_TOO_LONG':
      return `Sensor readings cover up to ${maxDays} days at a time. Pick a shorter period to see distance, diesel burned and mileage. Fuel bills are shown below.`;
    case 'READ_FAILED':
      return 'Sensor readings could not be loaded just now. Fuel bills are shown below; try again in a minute.';
    case 'NO_PERIOD':
    case 'PARTIAL_DAYS':
    default:
      return 'Pick a period to see distance, diesel burned and mileage from the sensors. Fuel bills are shown below.';
  }
}

const DISTANCE_SOURCE = {
  ODOMETER: 'Odometer',
  GPS: 'GPS path (odometer not sent)',
  REPORT: 'Daily engine report',
  MIXED: 'Odometer, and GPS path on days the odometer was not sent',
};

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

/**
 * A few days without a reading are normal for a truck in a month; the figure
 * turns amber only when a tenth of the period or more is missing (at least 2
 * days), so the colour points at trucks whose total is really short.
 */
export const isMaterialGap = (missingDays, periodDays) =>
  missingDays >= Math.max(2, Math.ceil((periodDays || 0) * 0.1));

/** Distance the truck measured, and how. `approx` marks a GPS-only figure. */
export function distanceCell(row, periodDays) {
  if (!row.sensorHasData) {
    return { text: '—', details: ['This truck sent no data in the period.'], missing: true };
  }
  if (row.sensorDistanceKm == null) {
    return { text: '—', details: ['No odometer or GPS distance in the period.'], missing: true };
  }
  const details = [`Source: ${DISTANCE_SOURCE[row.sensorDistanceSource] || 'Sensor'}`];
  if (row.sensorEmptyDays > 0) details.push(`No data on ${days(row.sensorEmptyDays)}`);
  if (row.sensorFrozenOdometerDays > 0) {
    details.push(`Odometer stuck on ${days(row.sensorFrozenOdometerDays)}`);
  }
  return {
    text: formatKm(row.sensorDistanceKm),
    details,
    approx: row.sensorDistanceSource === 'GPS',
    warn:
      isMaterialGap(row.sensorEmptyDays, periodDays) ||
      isMaterialGap(row.sensorFrozenOdometerDays, periodDays),
  };
}

/** Diesel the engine reported burning. */
export function burnedCell(row, periodDays) {
  if (row.sensorFuelL == null) {
    const reason = !row.sensorHasData
      ? 'This truck sent no data in the period.'
      : 'The engine sent no fuel figure in the period.';
    return { text: '—', details: [reason], missing: true };
  }
  const details = ['Source: engine fuel counter'];
  if (row.sensorFuelMissingDays > 0) {
    details.push(`No fuel figure on ${days(row.sensorFuelMissingDays)} the truck moved`);
  }
  return {
    text: formatLitres(row.sensorFuelL, { decimals: 0 }),
    details,
    warn: isMaterialGap(row.sensorFuelMissingDays, periodDays),
  };
}

/** Sensor km/L: the km and the litres of the same days. */
export function mileageCell(row) {
  if (row.sensorKmPerL == null) {
    return {
      text: '—',
      details: ['Needs distance and engine fuel from the same days.'],
      missing: true,
    };
  }
  return {
    text: `${formatNum(row.sensorKmPerL, { decimals: 2 })} km/L`,
    details: ['Distance ÷ diesel burned, on the days that have both'],
  };
}

/** Diesel on fuel bills in the period. A truck with no bill has billed 0 L. */
export function billedCell(row) {
  const bills = row.totalRefuels || 0;
  return {
    text: bills ? formatLitres(row.totalDieselLiters, { decimals: 0 }) : 'No bill',
    details: bills
      ? [`${bills} ${bills === 1 ? 'bill' : 'bills'} · ${formatINR(row.totalDieselCost)}`]
      : ['No fuel bill was logged for this truck in the period.'],
    missing: !bills,
  };
}

/**
 * Billed litres as a share of burned litres. A truck that burned diesel with no
 * bill at all is marked; a low share is explained but not coloured, because a
 * truck also burns diesel bought before the period and bills arrive late.
 */
export function billedShareCell(row) {
  if (row.billedVsBurnedPct == null) {
    return {
      text: '—',
      details: ['Needs the diesel burned from the engine.'],
      missing: true,
    };
  }
  const none = row.billedVsBurnedPct === 0;
  return {
    text: `${formatNum(row.billedVsBurnedPct)}%`,
    details: [
      `${formatLitres(row.totalDieselLiters, { decimals: 0 })} billed of ${formatLitres(row.sensorFuelL, { decimals: 0 })} burned`,
      none
        ? 'This truck burned diesel and has no bill in the period.'
        : row.billedVsBurnedPct < 50
          ? 'Under half has a bill. Bills may be missing; diesel bought before the period also counts here.'
          : 'Diesel bought just before or after the period shifts this figure.',
    ],
    warn: none,
  };
}

/** km/L the fuel bills give over completed full-tank cycles. */
export function recordedMileageCell(row) {
  const note = cycleNote(row.cycleCount, row.excludedCycleCount);
  if (row.averageEfficiencyKmpl == null) {
    return {
      text: '—',
      details: [note, 'From fuel bills: full tank to full tank.'],
      missing: true,
    };
  }
  return {
    text: `${formatNum(row.averageEfficiencyKmpl, { decimals: 2 })} km/L`,
    details: [note, 'From fuel bills: full tank to full tank.'],
  };
}

const RATE_SOURCE = {
  RECEIPT: "this truck's latest fuel bill",
  STATE_HISTORY: 'the diesel price of the state it last refuelled in',
};

/** Cost of the diesel burned, at the truck's rate. An estimate, not spend. */
export function fuelCostCell(row) {
  if (row.sensorFuelCost == null) {
    const reason =
      row.sensorFuelL == null
        ? 'Needs the diesel burned from the engine.'
        : 'No diesel rate for this truck: no bill rate and no state price.';
    return { text: '—', details: [reason], missing: true };
  }
  return {
    text: formatINR(row.sensorFuelCost),
    details: [
      `${formatLitres(row.sensorFuelL, { decimals: 0 })} × ${formatINR(row.fuelRateInrPerL, { decimals: 2 })}/L`,
      `Rate from ${RATE_SOURCE[row.fuelRateSource] || 'the fuel price record'}`,
    ],
  };
}

/** Diesel ₹ per km: rate ÷ sensor km/L. */
export function costPerKmCell(row) {
  if (row.sensorCostPerKm == null) {
    return { text: '—', details: ['Needs a diesel rate and a sensor km/L.'], missing: true };
  }
  return {
    text: formatINR(row.sensorCostPerKm, { decimals: 2 }),
    details: [
      `${formatINR(row.fuelRateInrPerL, { decimals: 2 })}/L ÷ ${formatNum(row.sensorKmPerL, { decimals: 2 })} km/L`,
    ],
  };
}

/**
 * The figures above the table. Each names what it rests on, so a total over
 * part of the fleet is never read as the whole fleet.
 */
export function vehicleSensorKpis(sensor) {
  if (!sensor) return [];
  const of = (n) => `${formatNum(n)} of ${formatNum(sensor.trucks)} trucks`;
  return [
    {
      key: 'distance',
      label: 'Distance',
      value: formatKm(sensor.distanceKm),
      note: of(sensor.trucksWithData),
      hint: `${of(sensor.trucksWithData)} sent data in the period.`,
    },
    {
      key: 'burned',
      label: 'Diesel burned',
      value: formatLitres(sensor.fuelL, { decimals: 0 }),
      note: of(sensor.trucksWithFuel),
      hint: `${of(sensor.trucksWithFuel)} send an engine fuel figure.`,
    },
    {
      key: 'mileage',
      label: 'Fleet mileage',
      value: sensor.kmPerL != null ? `${formatNum(sensor.kmPerL, { decimals: 2 })} km/L` : '—',
      note: of(sensor.trucksWithKmPerL),
      hint: 'Distance ÷ diesel burned over the trucks that have both, on the days that have both.',
    },
    {
      key: 'cost',
      label: 'Diesel cost (est.)',
      value: formatINR(sensor.fuelCost),
      note:
        sensor.unpricedFuelL > 0
          ? `${formatLitres(sensor.unpricedFuelL, { decimals: 0 })} not priced`
          : 'at truck rates',
      hint: 'Diesel burned × each truck’s rate: its latest bill rate, else the diesel price of the state it last refuelled in. Not billed spend.',
    },
    {
      key: 'billed',
      label: 'Diesel billed',
      value: formatLitres(sensor.billedLiters, { decimals: 0 }),
      note:
        sensor.billedVsBurnedPct != null
          ? `${formatNum(sensor.billedVsBurnedPct)}% of burned`
          : 'from fuel bills',
      hint:
        sensor.billedVsBurnedPct != null
          ? `Trucks with a measured burn have bills for ${formatLitres(sensor.billedOnMeasuredLiters, { decimals: 0 })} of the ${formatLitres(sensor.fuelL, { decimals: 0 })} they burned.`
          : 'Litres on fuel bills in the period.',
      tone: sensor.billedVsBurnedPct != null && sensor.billedVsBurnedPct < 50 ? 'warn' : null,
    },
  ];
}

/** The exported sheet: every sensor column, then the bill columns. */
export const VEHICLE_SENSOR_EXPORT_COLUMNS = [
  { key: 'registrationNumber', label: 'Vehicle' },
  { key: 'model', label: 'Model' },
  { key: 'driverName', label: 'Assigned driver' },
  { key: 'sensorDistanceKm', label: 'Distance, sensor (km)', type: 'number' },
  { key: 'sensorDistanceSource', label: 'Distance source' },
  { key: 'sensorFuelL', label: 'Diesel burned, sensor (L)', type: 'number' },
  { key: 'sensorKmPerL', label: 'Mileage, sensor (km/L)', type: 'number' },
  { key: 'sensorDefL', label: 'DEF used, sensor (L)', type: 'number' },
  { key: 'fuelRateInrPerL', label: 'Diesel rate (₹/L)', type: 'currency' },
  { key: 'fuelRateSource', label: 'Rate source' },
  { key: 'sensorFuelCost', label: 'Diesel cost, estimate (₹)', type: 'currency' },
  { key: 'sensorCostPerKm', label: 'Diesel ₹/km, estimate', type: 'currency' },
  { key: 'totalRefuels', label: 'Bills', type: 'number' },
  { key: 'totalDieselLiters', label: 'Diesel billed (L)', type: 'number' },
  { key: 'totalDieselCost', label: 'Diesel billed (₹)', type: 'currency' },
  { key: 'billedVsBurnedPct', label: 'Billed vs burned (%)', type: 'number' },
  { key: 'averageEfficiencyKmpl', label: 'Recorded km/L (bills)', type: 'number' },
  { key: 'cycleCount', label: 'Cycles used', type: 'number' },
  { key: 'excludedCycleCount', label: 'Cycles excluded', type: 'number' },
  { key: 'totalAdBlueLiters', label: 'AdBlue billed (L)', type: 'number' },
  { key: 'sensorEmptyDays', label: 'Days with no data', type: 'number' },
  { key: 'sensorFuelMissingDays', label: 'Driven days with no fuel figure', type: 'number' },
  { key: 'lastRefuelAt', label: 'Last bill', type: 'date' },
];
