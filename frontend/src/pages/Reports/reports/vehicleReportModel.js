/**
 * Vehicle Report, sensor first.
 *
 * Each truck's distance, diesel burned and km/L are what its own sensors
 * measured. Fuel bills sit beside them in their own columns and are only ever
 * compared with the sensors, never added to them or used to fill a gap. A
 * reading the sensors did not send is a dash with its reason, never 0.
 *
 * Every function that returns words takes `t` (the report's useCopy words) as
 * its last argument and falls back to English, which is what a downloaded
 * sheet and the unit tests read.
 *
 * Pure: unit tests live next to it.
 */

import { formatINR, formatKm, formatLitres, formatNum } from '../../../utils/formatters';
import { enT } from '../copy';
import { cycleNote } from './fleetReportUtils';
import { counted, rateSourceText } from './reportWords';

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
export function sensorGapNotice(meta, t = enT) {
  const sensor = meta?.sensor;
  if (!sensor || sensor.available) return null;
  const maxDays = sensor.maxDays || 92;
  switch (sensor.reason) {
    case 'PERIOD_TOO_LONG':
      return t('vehGapTooLong', { maxDays });
    case 'READ_FAILED':
      return t('vehGapFailed');
    case 'NO_PERIOD':
    case 'PARTIAL_DAYS':
    default:
      return t('vehGapPick');
  }
}

const DISTANCE_SOURCE = {
  ODOMETER: 'vehSrcOdometer',
  GPS: 'vehSrcGps',
  REPORT: 'vehSrcReport',
  MIXED: 'vehSrcMixed',
};

/**
 * A few days without a reading are normal for a truck in a month; the figure
 * turns amber only when a tenth of the period or more is missing (at least 2
 * days), so the colour points at trucks whose total is really short.
 */
export const isMaterialGap = (missingDays, periodDays) =>
  missingDays >= Math.max(2, Math.ceil((periodDays || 0) * 0.1));

/** Distance the truck measured, and how. `approx` marks a GPS-only figure. */
export function distanceCell(row, periodDays, t = enT) {
  if (!row.sensorHasData) {
    return { text: '—', details: [t('vehNoData')], missing: true };
  }
  if (row.sensorDistanceKm == null) {
    return { text: '—', details: [t('vehNoDistance')], missing: true };
  }
  const details = [t(DISTANCE_SOURCE[row.sensorDistanceSource] || 'vehSrcSensor')];
  if (row.sensorEmptyDays > 0) details.push(counted(t, 'vehNoDataOn', row.sensorEmptyDays));
  if (row.sensorFrozenOdometerDays > 0) {
    details.push(counted(t, 'vehOdoStuck', row.sensorFrozenOdometerDays));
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
export function burnedCell(row, periodDays, t = enT) {
  if (row.sensorFuelL == null) {
    const reason = !row.sensorHasData ? t('vehNoData') : t('vehNoFuelFigure');
    return { text: '—', details: [reason], missing: true };
  }
  const details = [t('vehSrcFuelCounter')];
  if (row.sensorFuelMissingDays > 0) {
    details.push(counted(t, 'vehNoFuelOn', row.sensorFuelMissingDays));
  }
  return {
    text: formatLitres(row.sensorFuelL, { decimals: 0 }),
    details,
    warn: isMaterialGap(row.sensorFuelMissingDays, periodDays),
  };
}

/** Sensor km/L: the km and the litres of the same days. */
export function mileageCell(row, t = enT) {
  if (row.sensorKmPerL == null) {
    return { text: '—', details: [t('vehMileageNeeds')], missing: true };
  }
  return {
    text: `${formatNum(row.sensorKmPerL, { decimals: 2 })} km/L`,
    details: [t('vehMileageHow')],
  };
}

/** Diesel on fuel bills in the period. A truck with no bill has billed 0 L. */
export function billedCell(row, t = enT) {
  const bills = row.totalRefuels || 0;
  return {
    text: bills ? formatLitres(row.totalDieselLiters, { decimals: 0 }) : t('vehNoBill'),
    details: bills
      ? [counted(t, 'vehBills', bills, { amount: formatINR(row.totalDieselCost) })]
      : [t('vehNoBillLogged')],
    missing: !bills,
  };
}

/**
 * Billed litres as a share of burned litres. A truck that burned diesel with no
 * bill at all is marked; a low share is explained but not coloured, because a
 * truck also burns diesel bought before the period and bills arrive late.
 */
export function billedShareCell(row, t = enT) {
  if (row.billedVsBurnedPct == null) {
    return { text: '—', details: [t('vehShareNeeds')], missing: true };
  }
  const none = row.billedVsBurnedPct === 0;
  return {
    text: `${formatNum(row.billedVsBurnedPct)}%`,
    details: [
      t('vehShareOf', {
        billed: formatLitres(row.totalDieselLiters, { decimals: 0 }),
        burned: formatLitres(row.sensorFuelL, { decimals: 0 }),
      }),
      none
        ? t('vehShareNone')
        : row.billedVsBurnedPct < 50
          ? t('vehShareUnderHalf')
          : t('vehShareShift'),
    ],
    warn: none,
  };
}

/** km/L the fuel bills give over completed full-tank cycles. */
export function recordedMileageCell(row, t = enT) {
  const note = cycleNote(row.cycleCount, row.excludedCycleCount, t);
  if (row.averageEfficiencyKmpl == null) {
    return { text: '—', details: [note, t('vehFromBills')], missing: true };
  }
  return {
    text: `${formatNum(row.averageEfficiencyKmpl, { decimals: 2 })} km/L`,
    details: [note, t('vehFromBills')],
  };
}

/** Cost of the diesel burned, at the truck's rate. An estimate, not spend. */
export function fuelCostCell(row, t = enT) {
  if (row.sensorFuelCost == null) {
    const reason = row.sensorFuelL == null ? t('vehShareNeeds') : t('noRate');
    return { text: '—', details: [reason], missing: true };
  }
  return {
    text: formatINR(row.sensorFuelCost),
    details: [
      `${formatLitres(row.sensorFuelL, { decimals: 0 })} × ${formatINR(row.fuelRateInrPerL, { decimals: 2 })}/L`,
      rateSourceText(row.fuelRateSource, t),
    ],
  };
}

/** Diesel ₹ per km: rate ÷ sensor km/L. */
export function costPerKmCell(row, t = enT) {
  if (row.sensorCostPerKm == null) {
    return { text: '—', details: [t('vehCostKmNeeds')], missing: true };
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
export function vehicleSensorKpis(sensor, t = enT) {
  if (!sensor) return [];
  const share = (n) => ({ n: formatNum(n), total: formatNum(sensor.trucks) });
  return [
    {
      key: 'distance',
      label: t('colDistance'),
      value: formatKm(sensor.distanceKm),
      note: t('vehOfTrucks', share(sensor.trucksWithData)),
      hint: t('vehKpiDistanceHint', share(sensor.trucksWithData)),
    },
    {
      key: 'burned',
      label: t('colBurned'),
      value: formatLitres(sensor.fuelL, { decimals: 0 }),
      note: t('vehOfTrucks', share(sensor.trucksWithFuel)),
      hint: t('vehKpiBurnedHint', share(sensor.trucksWithFuel)),
    },
    {
      key: 'mileage',
      label: t('vehKpiFleetMileage'),
      value: sensor.kmPerL != null ? `${formatNum(sensor.kmPerL, { decimals: 2 })} km/L` : '—',
      note: t('vehOfTrucks', share(sensor.trucksWithKmPerL)),
      hint: t('vehKpiMileageHint'),
    },
    {
      key: 'cost',
      label: t('colCostEst'),
      value: formatINR(sensor.fuelCost),
      note:
        sensor.unpricedFuelL > 0
          ? t('vehKpiNotPriced', { litres: formatLitres(sensor.unpricedFuelL, { decimals: 0 }) })
          : t('vehKpiAtRates'),
      hint: t('vehKpiCostHint'),
    },
    {
      key: 'billed',
      label: t('colBilled'),
      value: formatLitres(sensor.billedLiters, { decimals: 0 }),
      note:
        sensor.billedVsBurnedPct != null
          ? t('vehKpiPctBurned', { pct: formatNum(sensor.billedVsBurnedPct) })
          : t('vehKpiFromBills'),
      hint:
        sensor.billedVsBurnedPct != null
          ? t('vehKpiBilledHint', {
              billed: formatLitres(sensor.billedOnMeasuredLiters, { decimals: 0 }),
              burned: formatLitres(sensor.fuelL, { decimals: 0 }),
            })
          : t('vehKpiBilledHintNone'),
      tone: sensor.billedVsBurnedPct != null && sensor.billedVsBurnedPct < 50 ? 'warn' : null,
    },
  ];
}

/** The exported sheet: every sensor column, then the bill columns. A sheet is English. */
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
