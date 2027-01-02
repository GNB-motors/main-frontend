/**
 * Fuel Cycles, sensor first.
 *
 * A cycle runs from one full-tank bill to the next. Its distance, diesel burned
 * and km/L are what the truck's sensors measured between those two bills; the
 * figures worked out from the bills sit beside them in their own columns. The
 * two are compared, never added and never used to fill each other's gaps. A
 * figure that was not measured is a dash with its reason, never 0.
 *
 * Every function that returns words takes `t` (the report's useCopy words) as
 * its last argument and falls back to English, which is what the unit tests
 * read.
 *
 * Pure: unit tests live next to it.
 */

import { formatINR, formatKm, formatLitres, formatNum } from '../../../utils/formatters';
import { formatDateTimeIST, formatInIST } from '../../../utils/dateUtils';
import { PLAUSIBLE_KMPL } from '../../Mileage/cycleRows';
import { enT } from '../copy';
import { counted, rateSourceText } from './reportWords';

/** Rows per page: one-line rows, so a screen holds many more than the old 10. */
export const FUEL_CYCLE_PAGE_SIZE = 25;

/**
 * The report opens on completed cycles. An open cycle has no figures yet, and
 * the newest cycles are all open, so "all" opened on a page of dashes.
 */
export const DEFAULT_CYCLE_STATUS = 'COMPLETED';

const CYCLE_STATUSES = [
  { value: 'COMPLETED', key: 'cycOptCompleted' },
  { value: 'ONGOING', key: 'cycOptOpen' },
  { value: 'ALL', key: 'cycOptAll' },
];

/** The "Cycles" filter, in the app language. */
export const cycleStatusOptions = (t = enT) =>
  CYCLE_STATUSES.map(({ value, key }) => ({ value, label: t(key) }));

/** The status the request carries: the link's, else the report's default. */
export const cycleStatus = (filters) => filters?.status || DEFAULT_CYCLE_STATUS;

/**
 * True when the server sends the sensor half of each cycle. A server that does
 * not send it yet gets the older bill-only table.
 */
export function cycleSensorAnswered(response) {
  if (response?.summary?.sensor) return true;
  return (response?.data || []).some((row) => 'sensorFuelL' in row);
}

const DASH = '—';
const DAY_MS = 24 * 60 * 60 * 1000;
const known = (v) => typeof v === 'number' && Number.isFinite(v);
const positive = (v) => known(v) && v > 0;
const isOpen = (row) => row?.intervalStatus !== 'COMPLETED';
const day = (v) => (v ? formatInIST(v, 'D MMM YYYY') : null);
const km = (v) => formatNum(Math.round(v));
const litres = (v) => formatNum(v, { decimals: v < 100 ? 1 : 0 });
// A mistyped odometer gives figures like 2,333 km/L: grouped, and no false decimals.
const kmPerL = (v) => (v >= 100 ? formatNum(Math.round(v)) : v.toFixed(2));

/** Why a completed cycle has no sensor figure, in the owner's words. */
export function noSensorReason(row, t = enT) {
  if (isOpen(row)) return t('cycWhenClosed');
  switch (row?.fleetEdgeStatus) {
    case 'PENDING':
      return t('cycNoSensorPending');
    case 'FAILED':
      return t('cycNoSensorFailed');
    default:
      return t('cycNoSensorNone');
  }
}

/** Sensor figures that span only part of the cycle are marked, not hidden. */
const partNote = (row, t) => t('cycPartNote', { pct: row.sensorCoveragePct });

/** Whole days from the opening bill to the closing one (or to now, while open). */
export function cycleDays(row, now = Date.now()) {
  const start = Date.parse(row?.startDate ?? row?.date ?? '');
  const end = row?.endDate ? Date.parse(row.endDate) : now;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.floor((end - start) / DAY_MS);
}

/** The truck, with who was on the bills and what the odometer read on them. */
export function vehicleCell(row, t = enT) {
  const details = [
    row.driverName ? t('cycDriverOnBills', { name: row.driverName }) : t('cycNoDriverOnBills'),
  ];
  if (known(row.startOdo)) {
    details.push(
      t('cycOdoOnBills', {
        start: formatNum(row.startOdo),
        end: known(row.endOdo) ? formatNum(row.endOdo) : t('cycOdoOpen'),
      }),
    );
  }
  return { text: row.vehicleNumber || DASH, details, missing: !row.vehicleNumber };
}

export function openedCell(row, t = enT) {
  const at = row.startDate ?? row.date;
  if (!at) return { text: DASH, details: [t('cycOpenNoTime')], missing: true };
  return { text: day(at), details: [t('cycFullTankOn', { when: formatDateTimeIST(at) })] };
}

/** When the cycle closed, or how long it has been open. */
export function closedCell(row, now = Date.now(), t = enT) {
  const length = cycleDays(row, now);
  if (isOpen(row)) {
    return {
      text: length == null ? t('cycOpen') : counted(t, 'cycOpenDays', length),
      details: [t('cycNoFullTankSince')],
      muted: true,
    };
  }
  if (!row.endDate) {
    return { text: DASH, details: [t('cycCloseNoTime')], missing: true };
  }
  return {
    text: day(row.endDate),
    details: [
      t('cycFullTankOn', { when: formatDateTimeIST(row.endDate) }),
      length == null ? null : length < 1 ? t('cycLengthUnderDay') : counted(t, 'cycLength', length),
    ].filter(Boolean),
  };
}

/** Km the sensors measured over the cycle. */
export function sensorDistanceCell(row, t = enT) {
  if (!known(row.sensorDistanceKm)) {
    return { text: DASH, details: [noSensorReason(row, t)], missing: true };
  }
  return {
    text: km(row.sensorDistanceKm),
    details: [
      formatKm(row.sensorDistanceKm),
      row.sensorPartial ? partNote(row, t) : t('cycFromOdo'),
    ],
    approx: row.sensorPartial,
    warn: row.sensorPartial,
  };
}

/** Km between the odometer figures typed on the two bills. */
export function recordedDistanceCell(row, t = enT) {
  if (isOpen(row)) return { text: DASH, details: [t('cycWhenClosed')], missing: true };
  if (!positive(row.distanceKm)) {
    return { text: DASH, details: [t('cycBillsNoDistance')], missing: true };
  }
  const details = [formatKm(row.distanceKm)];
  if (known(row.startOdo) && known(row.endOdo)) {
    details.push(
      t('cycOdoOnBills', { start: formatNum(row.startOdo), end: formatNum(row.endOdo) }),
    );
  }
  return { text: km(row.distanceKm), details, warn: row.recordedVsSensor?.distance === true };
}

/** Diesel the engine reported burning over the cycle. */
export function burnedCell(row, t = enT) {
  if (!known(row.sensorFuelL)) {
    return { text: DASH, details: [noSensorReason(row, t)], missing: true };
  }
  return {
    text: litres(row.sensorFuelL),
    details: [
      formatLitres(row.sensorFuelL),
      row.sensorPartial ? partNote(row, t) : t('cycFromFuelCounter'),
    ],
    approx: row.sensorPartial,
    warn: row.sensorPartial,
  };
}

/**
 * Diesel on the bills of a closed cycle: the closing full tank plus any top-ups.
 * An open cycle shows a dash: the litres that opened it belong to the cycle
 * before, and showing them here put the same bill on two rows.
 */
export function billedCell(row, t = enT) {
  if (isOpen(row)) return { text: DASH, details: [t('cycWhenClosed')], missing: true };
  if (!positive(row.fuelLiters)) {
    return { text: DASH, details: [t('cycNoLitres')], missing: true };
  }
  const details = [formatLitres(row.fuelLiters), t('cycBilledHow')];
  if (positive(row.cost)) details.push(t('cycBillAmount', { amount: formatINR(row.cost) }));
  return { text: litres(row.fuelLiters), details, warn: row.recordedVsSensor?.fuel === true };
}

/** Sensor km/L: sensor km ÷ diesel burned. */
export function sensorMileageCell(row, t = enT) {
  if (!known(row.sensorKmPerL)) {
    const reason =
      known(row.sensorDistanceKm) || known(row.sensorFuelL)
        ? t('cycSensorKmplNeeds')
        : noSensorReason(row, t);
    return { text: DASH, details: [reason], missing: true };
  }
  return {
    text: kmPerL(row.sensorKmPerL),
    details: [
      `${kmPerL(row.sensorKmPerL)} km/L`,
      row.sensorPartial ? partNote(row, t) : t('cycSensorKmplHow'),
    ],
    approx: row.sensorPartial,
    warn: row.sensorPartial,
  };
}

/** km/L the bills give. Shown even when no truck can do it, marked. */
export function recordedMileageCell(row, t = enT) {
  if (isOpen(row)) return { text: DASH, details: [t('cycWhenClosed')], missing: true };
  if (!positive(row.mileageKmPerL)) {
    return { text: DASH, details: [t('cycRecordedNeeds')], missing: true };
  }
  const impossible = row.quality === 'IMPLAUSIBLE_KMPL';
  return {
    text: kmPerL(row.mileageKmPerL),
    details: [
      `${kmPerL(row.mileageKmPerL)} km/L`,
      impossible
        ? t('cycImpossible', { min: PLAUSIBLE_KMPL.min, max: PLAUSIBLE_KMPL.max })
        : t('cycRecordedHow'),
    ],
    warn: impossible || row.recordedVsSensor?.mileage === true,
  };
}

/** DEF the sensors saw used over the cycle. */
export function defCell(row, t = enT) {
  if (!positive(row.sensorDefL)) {
    const reason = isOpen(row) ? t('cycWhenClosed') : t('cycNoDef');
    return { text: DASH, details: [reason], missing: true };
  }
  return {
    text: formatNum(row.sensorDefL, { decimals: 1 }),
    details: [formatLitres(row.sensorDefL), t('cycFromDef')],
  };
}

/** Cost of the diesel burned, at the truck's rate. An estimate, not spend. */
export function costCell(row, t = enT) {
  if (!known(row.sensorFuelCost)) {
    const reason = !known(row.sensorFuelL) ? noSensorReason(row, t) : t('noRate');
    return { text: DASH, details: [reason], missing: true };
  }
  const details = [
    `${formatLitres(row.sensorFuelL)} × ${formatINR(row.fuelRateInrPerL, { decimals: 2 })}/L`,
    rateSourceText(row.fuelRateSource, t),
  ];
  if (row.sensorPartial) details.push(partNote(row, t));
  return {
    text: formatINR(row.sensorFuelCost),
    details,
    approx: row.sensorPartial,
    warn: row.sensorPartial,
  };
}

/** "+4%", "−12%", or "far above" once a percentage stops meaning anything. */
function gap(recorded, sensor, t) {
  const pct = Math.round(((recorded - sensor) / sensor) * 100);
  if (pct >= 1000) return t('cycFarAbove');
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
}

/**
 * Recorded against sensor, as the plain gap between the two. The server marks
 * the gaps it finds large (`recordedVsSensor`); the rest are shown as they are,
 * with no verdict. A cycle the sensors covered only in part is not compared.
 */
export function compareCell(row, t = enT) {
  if (isOpen(row)) {
    return { text: t('cycStillOpen'), details: [t('cycWhenClosed')], muted: true };
  }
  if (!known(row.sensorDistanceKm) && !known(row.sensorFuelL)) {
    return { text: t('cycNoSensorFigures'), details: [noSensorReason(row, t)], muted: true };
  }
  if (row.sensorPartial) {
    return {
      text: t('cycCovered', { pct: row.sensorCoveragePct }),
      details: [t('cycNotCompared', { pct: row.sensorCoveragePct }), t('cycPartWhy')],
      warn: true,
    };
  }

  const parts = [];
  const details = [];
  if (positive(row.sensorDistanceKm)) {
    if (positive(row.distanceKm)) {
      parts.push(t('cycCmpKm', { gap: gap(row.distanceKm, row.sensorDistanceKm, t) }));
      details.push(
        t('cycCmpDistance', {
          bills: formatKm(row.distanceKm),
          sensors: formatKm(row.sensorDistanceKm),
        }),
      );
    } else {
      parts.push(t('cycCmpKmNone'));
      details.push(t('cycCmpDistanceNone', { sensors: formatKm(row.sensorDistanceKm) }));
    }
  }
  if (positive(row.sensorFuelL)) {
    if (positive(row.fuelLiters)) {
      parts.push(t('cycCmpDiesel', { gap: gap(row.fuelLiters, row.sensorFuelL, t) }));
      details.push(
        t('cycCmpDieselDetail', {
          billed: formatLitres(row.fuelLiters),
          burned: formatLitres(row.sensorFuelL),
        }),
      );
    } else {
      parts.push(t('cycCmpDieselNone'));
      details.push(t('cycCmpDieselNoneDetail', { burned: formatLitres(row.sensorFuelL) }));
    }
  }
  if (!parts.length) {
    return { text: DASH, details: [t('cycNothingMeasured')], missing: true };
  }
  const flags = row.recordedVsSensor || {};
  const flagged = flags.distance === true || flags.fuel === true || flags.mileage === true;
  details.push(flagged ? t('cycGapLarge') : t('cycGapHow'));
  return { text: parts.join(' · '), details, warn: flagged };
}

/**
 * The figures above the table. Each names the cycles it rests on, so a ratio
 * over some cycles is never read as every cycle.
 */
export function fuelCycleKpis(summary, t = enT) {
  if (!summary) return [];
  const sensor = summary.sensor || {};
  const completed = summary.completedCycles || 0;
  const total = summary.totalCycles || 0;
  const measured = sensor.cycles || 0;
  const partial = sensor.partialCycles || 0;
  const excluded = summary.excludedCycles || 0;
  const gaps = summary.disagreeCycles || 0;
  const cycles = (n) => t(n === 1 ? 'cycleOne' : 'cycleMany', { n: formatNum(n) });
  return [
    {
      key: 'completed',
      label: t('cycKpiCompleted'),
      value: formatNum(completed),
      note: total > completed ? t('cycKpiOf', { cycles: cycles(total) }) : t('cycKpiFullToFull'),
      hint: t('cycKpiCompletedHint'),
    },
    {
      key: 'sensor',
      label: t('cycKpiSensor'),
      value: known(sensor.kmPerL) ? `${kmPerL(sensor.kmPerL)} km/L` : DASH,
      note: measured ? t('cycKpiMeasured', { cycles: cycles(measured) }) : t('cycKpiNoneMeasured'),
      hint: [
        t('cycKpiSensorHint', { cycles: cycles(measured) }),
        partial
          ? t(partial === 1 ? 'cycKpiSensorPartOne' : 'cycKpiSensorPartMany', {
              cycles: cycles(partial),
            })
          : null,
      ]
        .filter(Boolean)
        .join(' '),
    },
    {
      key: 'recorded',
      label: t('kpiRecordedMileage'),
      value: known(summary.recordedKmPerL) ? `${kmPerL(summary.recordedKmPerL)} km/L` : DASH,
      note: excluded
        ? t('cycKpiLeftOut', {
            cycles: cycles(Math.max(0, completed - excluded)),
            n: formatNum(excluded),
          })
        : cycles(completed),
      hint: t('cycKpiRecordedHint', { min: PLAUSIBLE_KMPL.min, max: PLAUSIBLE_KMPL.max }),
    },
    {
      key: 'gaps',
      label: t('cycKpiGaps'),
      value: formatNum(gaps),
      note: measured ? t('cycKpiCompared', { cycles: cycles(measured) }) : t('cycKpiNothing'),
      hint: t('cycKpiGapsHint'),
      tone: gaps > 0 ? 'warn' : null,
    },
  ];
}
