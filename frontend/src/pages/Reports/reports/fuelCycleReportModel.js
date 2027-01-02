/**
 * Fuel Cycles, sensor first.
 *
 * A cycle runs from one full-tank bill to the next. Its distance, diesel burned
 * and km/L are what the truck's sensors measured between those two bills; the
 * figures worked out from the bills sit beside them in their own columns. The
 * two are compared, never added and never used to fill each other's gaps. A
 * figure that was not measured is a dash with its reason, never 0.
 *
 * Pure: unit tests live next to it.
 */

import { formatINR, formatKm, formatLitres, formatNum } from '../../../utils/formatters';
import { formatDateTimeIST, formatInIST } from '../../../utils/dateUtils';
import { PLAUSIBLE_KMPL } from '../../Mileage/cycleRows';

/** Rows per page: one-line rows, so a screen holds many more than the old 10. */
export const FUEL_CYCLE_PAGE_SIZE = 25;

/**
 * The report opens on completed cycles. An open cycle has no figures yet, and
 * the newest cycles are all open, so "all" opened on a page of dashes.
 */
export const DEFAULT_CYCLE_STATUS = 'COMPLETED';

export const CYCLE_STATUS_OPTIONS = [
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ONGOING', label: 'Open' },
  { value: 'ALL', label: 'All cycles' },
];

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
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const km = (v) => formatNum(Math.round(v));
const litres = (v) => formatNum(v, { decimals: v < 100 ? 1 : 0 });
// A mistyped odometer gives figures like 2,333 km/L: grouped, and no false decimals.
const kmPerL = (v) => (v >= 100 ? formatNum(Math.round(v)) : v.toFixed(2));

const WHEN_CLOSED = 'Worked out when the next full-tank bill closes this cycle.';

/** Why a completed cycle has no sensor figure, in the owner's words. */
export function noSensorReason(row) {
  if (isOpen(row)) return WHEN_CLOSED;
  switch (row?.fleetEdgeStatus) {
    case 'PENDING':
      return 'The sensor readings for this cycle have not been worked out yet.';
    case 'FAILED':
      return 'The sensor readings for this cycle could not be worked out.';
    default:
      return 'The truck sent no sensor readings during this cycle.';
  }
}

/** Sensor figures that span only part of the cycle are marked, not hidden. */
const partNote = (row) =>
  `Sensor readings span ${row.sensorCoveragePct}% of this cycle, so this is part of the cycle.`;

/** Whole days from the opening bill to the closing one (or to now, while open). */
export function cycleDays(row, now = Date.now()) {
  const start = Date.parse(row?.startDate ?? row?.date ?? '');
  const end = row?.endDate ? Date.parse(row.endDate) : now;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.floor((end - start) / DAY_MS);
}

/** The truck, with who was on the bills and what the odometer read on them. */
export function vehicleCell(row) {
  const details = [
    row.driverName ? `Driver on the bills: ${row.driverName}` : 'No driver on the bills',
  ];
  if (known(row.startOdo)) {
    details.push(
      `Odometer on the bills: ${formatNum(row.startOdo)} → ${
        known(row.endOdo) ? formatNum(row.endOdo) : 'open'
      }`,
    );
  }
  return { text: row.vehicleNumber || DASH, details, missing: !row.vehicleNumber };
}

export function openedCell(row) {
  const at = row.startDate ?? row.date;
  if (!at) return { text: DASH, details: ['Opening bill time not recorded.'], missing: true };
  return { text: day(at), details: [`Full tank on ${formatDateTimeIST(at)}`] };
}

/** When the cycle closed, or how long it has been open. */
export function closedCell(row, now = Date.now()) {
  const length = cycleDays(row, now);
  if (isOpen(row)) {
    return {
      text: length == null ? 'Open' : `Open ${days(length)}`,
      details: ['No full-tank bill has been logged since the opening one.'],
      muted: true,
    };
  }
  if (!row.endDate) {
    return { text: DASH, details: ['Closing bill time not recorded.'], missing: true };
  }
  return {
    text: day(row.endDate),
    details: [
      `Full tank on ${formatDateTimeIST(row.endDate)}`,
      length == null ? null : `Cycle length: ${length < 1 ? 'under a day' : days(length)}`,
    ].filter(Boolean),
  };
}

/** Km the sensors measured over the cycle. */
export function sensorDistanceCell(row) {
  if (!known(row.sensorDistanceKm)) {
    return { text: DASH, details: [noSensorReason(row)], missing: true };
  }
  return {
    text: km(row.sensorDistanceKm),
    details: [
      formatKm(row.sensorDistanceKm),
      row.sensorPartial ? partNote(row) : "From the truck's odometer readings over the cycle.",
    ],
    approx: row.sensorPartial,
    warn: row.sensorPartial,
  };
}

/** Km between the odometer figures typed on the two bills. */
export function recordedDistanceCell(row) {
  if (isOpen(row)) return { text: DASH, details: [WHEN_CLOSED], missing: true };
  if (!positive(row.distanceKm)) {
    return {
      text: DASH,
      details: ['The bills give no distance: an odometer figure is missing or did not change.'],
      missing: true,
    };
  }
  const details = [formatKm(row.distanceKm)];
  if (known(row.startOdo) && known(row.endOdo)) {
    details.push(`Odometer on the bills: ${formatNum(row.startOdo)} → ${formatNum(row.endOdo)}`);
  }
  return { text: km(row.distanceKm), details, warn: row.recordedVsSensor?.distance === true };
}

/** Diesel the engine reported burning over the cycle. */
export function burnedCell(row) {
  if (!known(row.sensorFuelL)) {
    return { text: DASH, details: [noSensorReason(row)], missing: true };
  }
  return {
    text: litres(row.sensorFuelL),
    details: [
      formatLitres(row.sensorFuelL),
      row.sensorPartial ? partNote(row) : "From the engine's fuel counter over the cycle.",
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
export function billedCell(row) {
  if (isOpen(row)) return { text: DASH, details: [WHEN_CLOSED], missing: true };
  if (!positive(row.fuelLiters)) {
    return { text: DASH, details: ['No litres on the bills of this cycle.'], missing: true };
  }
  const details = [
    formatLitres(row.fuelLiters),
    'The closing full tank plus any top-ups in the cycle.',
  ];
  if (positive(row.cost)) details.push(`Bill amount: ${formatINR(row.cost)}`);
  return { text: litres(row.fuelLiters), details, warn: row.recordedVsSensor?.fuel === true };
}

/** Sensor km/L: sensor km ÷ diesel burned. */
export function sensorMileageCell(row) {
  if (!known(row.sensorKmPerL)) {
    const reason =
      known(row.sensorDistanceKm) || known(row.sensorFuelL)
        ? 'Needs both the sensor distance and the diesel burned.'
        : noSensorReason(row);
    return { text: DASH, details: [reason], missing: true };
  }
  return {
    text: kmPerL(row.sensorKmPerL),
    details: [
      `${kmPerL(row.sensorKmPerL)} km/L`,
      row.sensorPartial ? partNote(row) : 'Sensor km ÷ diesel burned.',
    ],
    approx: row.sensorPartial,
    warn: row.sensorPartial,
  };
}

/** km/L the bills give. Shown even when no truck can do it, marked. */
export function recordedMileageCell(row) {
  if (isOpen(row)) return { text: DASH, details: [WHEN_CLOSED], missing: true };
  if (!positive(row.mileageKmPerL)) {
    return {
      text: DASH,
      details: ['Needs a distance and litres from the bills.'],
      missing: true,
    };
  }
  const impossible = row.quality === 'IMPLAUSIBLE_KMPL';
  return {
    text: kmPerL(row.mileageKmPerL),
    details: [
      `${kmPerL(row.mileageKmPerL)} km/L`,
      impossible
        ? `Outside ${PLAUSIBLE_KMPL.min}–${PLAUSIBLE_KMPL.max} km/L, which a truck cannot do. Left out of the recorded mileage above. Check the odometer and litres on the bills.`
        : 'Recorded km ÷ diesel billed.',
    ],
    warn: impossible || row.recordedVsSensor?.mileage === true,
  };
}

/** DEF the sensors saw used over the cycle. */
export function defCell(row) {
  if (!positive(row.sensorDefL)) {
    const reason = isOpen(row) ? WHEN_CLOSED : 'No DEF reading from this truck for the cycle.';
    return { text: DASH, details: [reason], missing: true };
  }
  return {
    text: formatNum(row.sensorDefL, { decimals: 1 }),
    details: [formatLitres(row.sensorDefL), "From the truck's DEF readings over the cycle."],
  };
}

const RATE_SOURCE = {
  RECEIPT: "this truck's latest fuel bill",
  STATE_HISTORY: 'the diesel price of the state it last refuelled in',
};

/** Cost of the diesel burned, at the truck's rate. An estimate, not spend. */
export function costCell(row) {
  if (!known(row.sensorFuelCost)) {
    const reason = !known(row.sensorFuelL)
      ? noSensorReason(row)
      : 'No diesel rate for this truck: no bill rate and no state price.';
    return { text: DASH, details: [reason], missing: true };
  }
  const details = [
    `${formatLitres(row.sensorFuelL)} × ${formatINR(row.fuelRateInrPerL, { decimals: 2 })}/L`,
    `Rate from ${RATE_SOURCE[row.fuelRateSource] || 'the fuel price record'}`,
  ];
  if (row.sensorPartial) details.push(partNote(row));
  return {
    text: formatINR(row.sensorFuelCost),
    details,
    approx: row.sensorPartial,
    warn: row.sensorPartial,
  };
}

/** "+4%", "−12%", or "far above" once a percentage stops meaning anything. */
function gap(recorded, sensor) {
  const pct = Math.round(((recorded - sensor) / sensor) * 100);
  if (pct >= 1000) return 'far above';
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
}

/**
 * Recorded against sensor, as the plain gap between the two. The server marks
 * the gaps it finds large (`recordedVsSensor`); the rest are shown as they are,
 * with no verdict. A cycle the sensors covered only in part is not compared.
 */
export function compareCell(row) {
  if (isOpen(row)) {
    return { text: 'Cycle still open', details: [WHEN_CLOSED], muted: true };
  }
  if (!known(row.sensorDistanceKm) && !known(row.sensorFuelL)) {
    return { text: 'No sensor figures', details: [noSensorReason(row)], muted: true };
  }
  if (row.sensorPartial) {
    return {
      text: `Sensors covered ${row.sensorCoveragePct}%`,
      details: [
        `Sensor readings span ${row.sensorCoveragePct}% of this cycle, so the two sets of figures are not compared.`,
        'The cycle opened before this truck began sending readings, or readings stopped part of the way.',
      ],
      warn: true,
    };
  }

  const parts = [];
  const details = [];
  if (positive(row.sensorDistanceKm)) {
    if (positive(row.distanceKm)) {
      parts.push(`km ${gap(row.distanceKm, row.sensorDistanceKm)}`);
      details.push(
        `Distance: bills ${formatKm(row.distanceKm)}, sensors ${formatKm(row.sensorDistanceKm)}`,
      );
    } else {
      parts.push('km not recorded');
      details.push(`Distance: none on the bills, sensors ${formatKm(row.sensorDistanceKm)}`);
    }
  }
  if (positive(row.sensorFuelL)) {
    if (positive(row.fuelLiters)) {
      parts.push(`diesel ${gap(row.fuelLiters, row.sensorFuelL)}`);
      details.push(
        `Diesel: billed ${formatLitres(row.fuelLiters)}, burned ${formatLitres(row.sensorFuelL)}`,
      );
    } else {
      parts.push('diesel not billed');
      details.push(`Diesel: none on the bills, burned ${formatLitres(row.sensorFuelL)}`);
    }
  }
  if (!parts.length) {
    return {
      text: DASH,
      details: ['The sensors measured no distance or diesel.'],
      missing: true,
    };
  }
  const flags = row.recordedVsSensor || {};
  const flagged = flags.distance === true || flags.fuel === true || flags.mileage === true;
  details.push(
    flagged
      ? 'The gap is large. Check the odometer and litres on the bills against the sensor figures.'
      : 'Recorded is shown as more (+) or less (−) than the sensor figure.',
  );
  return { text: parts.join(' · '), details, warn: flagged };
}

/**
 * The figures above the table. Each names the cycles it rests on, so a ratio
 * over some cycles is never read as every cycle.
 */
export function fuelCycleKpis(summary) {
  if (!summary) return [];
  const sensor = summary.sensor || {};
  const completed = summary.completedCycles || 0;
  const total = summary.totalCycles || 0;
  const measured = sensor.cycles || 0;
  const partial = sensor.partialCycles || 0;
  const excluded = summary.excludedCycles || 0;
  const gaps = summary.disagreeCycles || 0;
  const cycles = (n) => `${formatNum(n)} ${n === 1 ? 'cycle' : 'cycles'}`;
  return [
    {
      key: 'completed',
      label: 'Completed cycles',
      value: formatNum(completed),
      note: total > completed ? `of ${cycles(total)}` : 'full tank to full tank',
      hint: 'A cycle runs from one full-tank bill to the next. An open cycle has no figures yet.',
    },
    {
      key: 'sensor',
      label: 'Sensor mileage',
      value: known(sensor.kmPerL) ? `${kmPerL(sensor.kmPerL)} km/L` : DASH,
      note: measured ? `${cycles(measured)} measured` : 'no cycle measured',
      hint: `Sensor km ÷ diesel burned over the ${cycles(measured)} the sensors covered from start to end.${
        partial
          ? ` ${cycles(partial)} covered only in part ${partial === 1 ? 'is' : 'are'} left out.`
          : ''
      }`,
    },
    {
      key: 'recorded',
      label: 'Recorded mileage',
      value: known(summary.recordedKmPerL) ? `${kmPerL(summary.recordedKmPerL)} km/L` : DASH,
      note: excluded
        ? `${cycles(Math.max(0, completed - excluded))} · ${formatNum(excluded)} left out`
        : cycles(completed),
      hint: `Recorded km ÷ diesel billed over completed cycles whose km/L a truck can do (${PLAUSIBLE_KMPL.min}–${PLAUSIBLE_KMPL.max}). A cycle outside that has a wrong or missing odometer or litres figure and is left out.`,
    },
    {
      key: 'gaps',
      label: 'Large gaps',
      value: formatNum(gaps),
      note: measured ? `of ${cycles(measured)} compared` : 'nothing to compare',
      hint: 'Completed cycles where the recorded km, diesel or km/L is far from what the sensors measured.',
      tone: gaps > 0 ? 'warn' : null,
    },
  ];
}
