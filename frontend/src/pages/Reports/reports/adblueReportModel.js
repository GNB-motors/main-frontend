import { formatINR, formatNum, timeAgo } from '../../../utils/formatters';
import { humanDateTime } from '../../Mileage/mileageDates';

/**
 * Pure model of the AdBlue Report: the KPI strip, the one-line note and the
 * text of every table cell, built from GET /api/adblue-logs/comparison.
 *
 * Three figures sit side by side and are never added together or subtracted:
 * what the engine's DEF counter says was used, what the DEF tank sensor saw
 * going in, and what people logged by hand. A figure with no reading is a dash
 * whose tooltip says why, never 0.
 */

export const ADBLUE_PAGE_SIZE = 25;
/** The endpoint's largest page (limit ≤ 100). */
export const ADBLUE_EXPORT_PAGE_SIZE = 100;
/** The window the API itself answers for when no dates are sent. */
export const ADBLUE_DEFAULT_DATES = '30DAYS';

const DEFAULT_LOW_PERCENT = 15;
const DAY_MS = 24 * 60 * 60 * 1000;
const DASH = '—';

const known = (v) => typeof v === 'number' && Number.isFinite(v);
const whole = (v) => (known(v) ? v : 0);
const one = (v) => formatNum(v, { decimals: 1 });
const litres = (v) => `${one(v)} L`;
const counted = (n, single, many) => `${formatNum(n)} ${n === 1 ? single : many}`;
const lines = (...items) => items.filter(Boolean);
const missing = (...why) => ({ text: DASH, missing: true, details: lines(...why) });

/** A server that sends the tank sensor's fills (older ones send none). */
export const sendsSensorFills = (summary) => Boolean(summary) && 'totalSensorFillLitres' in summary;

export const lowPercentOf = (methodology) =>
  known(methodology?.lowTankPercent) ? methodology.lowTankPercent : DEFAULT_LOW_PERCENT;

/** The truck's DEF use counter stays at 0 while it burns diesel: a missing reading. */
export const defUseNotReported = (row) =>
  row.telemetryConsumedLitres === 0 && row.defUseReported === false;

/**
 * True or false only on a level read in the last 24 hours; null when there is
 * no fresh level to judge. An older server does not send `tankLow`.
 */
export function isTankLow(row, lowPercent = DEFAULT_LOW_PERCENT) {
  if (typeof row.tankLow === 'boolean') return row.tankLow;
  if (!row.isFresh || !known(row.currentDefLevel)) return null;
  return row.currentDefLevel < lowPercent;
}

const named = (value) => Boolean(value) && value !== '-' && value !== 'NA';

export function truckCell(row) {
  return {
    text: row.registrationNumber || DASH,
    details: [named(row.model) ? `Model ${row.model}` : 'Model not on record'],
  };
}

export function usedCell(row) {
  const used = row.telemetryConsumedLitres;
  if (!known(used)) return missing('This truck sent no DEF use reading in these dates.');
  if (defUseNotReported(row)) {
    return missing(
      'This truck’s DEF use counter is not reporting: it burns diesel while the counter stays at 0.',
      'The figure is missing, not zero.',
    );
  }
  const hours = row.telemetryHours ? `${formatNum(row.telemetryHours)} hours of readings` : null;
  if (used === 0) {
    return {
      text: '0',
      muted: true,
      details: lines(
        'The truck’s DEF use counter shows 0 L in these dates.',
        row.defUseReported === null
          ? 'It burned too little diesel to tell whether the counter is working.'
          : null,
        hours,
      ),
    };
  }
  return { text: one(used), details: lines('From the truck’s own DEF use counter.', hours) };
}

export function fillsCell(row) {
  const filled = row.sensorFillLitres;
  if (!known(filled)) {
    return missing('No DEF tank readings for this truck, so its fills cannot be seen.');
  }
  const partial = row.sensorFillsFrom
    ? `Tank readings start ${humanDateTime(row.sensorFillsFrom)}: fills before that are not counted.`
    : null;
  const count = whole(row.sensorFillCount);
  if (!count) {
    return {
      text: '0',
      muted: true,
      warn: Boolean(partial),
      details: lines('The tank sensor saw no fill in these dates.', partial),
    };
  }
  return {
    text: one(filled),
    warn: Boolean(partial),
    details: lines(
      `${counted(count, 'fill', 'fills')} seen by the tank sensor`,
      row.lastSensorFillAt ? `Last fill ${humanDateTime(row.lastSensorFillAt)}` : null,
      partial,
    ),
  };
}

export function loggedCell(row) {
  const count = whole(row.additionCount);
  if (!count) return missing('No AdBlue top-up was logged for this truck in these dates.');
  return {
    text: one(row.recordedLitres),
    details: lines(
      `${counted(count, 'top-up', 'top-ups')} logged by hand`,
      row.recordedAmount > 0 ? `${formatINR(row.recordedAmount)} paid` : 'No amount on the entries',
      row.lastAdditionAt ? `Last logged ${humanDateTime(row.lastAdditionAt)}` : null,
    ),
  };
}

export function tankCell(row, lowPercent = DEFAULT_LOW_PERCENT) {
  const level = row.currentDefLevel;
  if (!known(level)) return missing('This truck sends no DEF tank level.');
  const hasLitres = known(row.currentDefLitres);
  const low = isTankLow(row, lowPercent) === true;
  const stale = !row.isFresh;
  return {
    text: `${formatNum(Math.round(level))}%${hasLitres ? ` · ${litres(row.currentDefLitres)}` : ''}`,
    bad: low,
    warn: stale,
    details: lines(
      row.lastSyncedAt ? `Read ${humanDateTime(row.lastSyncedAt)}` : null,
      stale ? 'Older than 24 hours: the level may have changed since.' : null,
      low ? `Under ${lowPercent}%: top up soon.` : null,
      hasLitres ? null : 'The tank size is not reported, so litres are not shown.',
    ),
  };
}

export function readingCell(row, now = Date.now()) {
  if (!row.lastSyncedAt) return missing('No DEF tank level in the last 30 days.');
  return {
    text: timeAgo(row.lastSyncedAt, now),
    warn: !row.isFresh,
    details: lines(humanDateTime(row.lastSyncedAt), row.isFresh ? null : 'Older than 24 hours.'),
  };
}

/**
 * The state of the tank reading, in the owner's words. The server's own reason
 * text is not shown: it names the telematics provider.
 * @returns {{ label: string, tone: 'ok'|'caution'|'critical'|'inert', details: string[] }}
 */
export function statusOf(row, lowPercent = DEFAULT_LOW_PERCENT) {
  if (isTankLow(row, lowPercent) === true) {
    return {
      label: 'Tank low',
      tone: 'critical',
      details: [`The DEF tank is under ${lowPercent}% on a reading from the last 24 hours.`],
    };
  }
  if (row.status === 'REVIEW') {
    return {
      label: 'Check',
      tone: 'caution',
      details: [
        'More AdBlue was logged than the truck used, and the tank is still under 30%.',
        'A reason to look, not proof of anything.',
      ],
    };
  }
  if (row.status === 'STALE') {
    return {
      label: 'Old reading',
      tone: 'caution',
      details: ['The last tank level is more than 24 hours old.'],
    };
  }
  if (row.status === 'NO_DATA') {
    return {
      label: 'No reading',
      tone: 'inert',
      details: ['This truck sent no DEF reading in these dates.'],
    };
  }
  if (!known(row.currentDefLevel)) {
    return {
      label: 'No tank level',
      tone: 'inert',
      details: ['DEF use is reported, but this truck sends no tank level.'],
    };
  }
  return {
    label: 'OK',
    tone: 'ok',
    details: [`The tank level is fresh and at or above ${lowPercent}%.`],
  };
}

/** The KPI strip of a server that sends no sensor fills yet. */
function legacyKpis(summary) {
  const review = whole(summary.reviewCount);
  return [
    {
      key: 'used',
      label: 'DEF used',
      value: known(summary.totalTelemetryConsumedLitres)
        ? litres(summary.totalTelemetryConsumedLitres)
        : DASH,
      note: 'from the trucks’ counters',
      hint: 'AdBlue the engines used, from each truck’s own DEF use counter.',
    },
    {
      key: 'logged',
      label: 'Logged manually',
      value: summary.totalRecordedLitres > 0 ? litres(summary.totalRecordedLitres) : DASH,
      note: summary.totalRecordedLitres > 0 ? 'top-ups entered by hand' : 'no top-up logged',
      hint: 'AdBlue top-ups people entered for these dates.',
    },
    {
      key: 'level',
      label: 'Average tank level',
      value: known(summary.averageCurrentDefLevel)
        ? `${formatNum(Math.round(summary.averageCurrentDefLevel))}%`
        : DASH,
      note: `across ${counted(whole(summary.freshLiveVehicleCount), 'truck', 'trucks')}`,
      hint: 'Across the trucks whose DEF tank level was read in the last 24 hours.',
    },
    {
      key: 'check',
      label: 'To check',
      value: formatNum(review),
      tone: review ? 'orange' : undefined,
      note: 'tank low or figures disagree',
      hint: 'Trucks whose DEF tank is low, or that logged more AdBlue than they used while the tank is still low.',
    },
  ];
}

export function adblueKpis(summary, methodology) {
  if (!summary) return null;
  if (!sendsSensorFills(summary)) return legacyKpis(summary);

  const lowPercent = lowPercentOf(methodology);
  const unreported = whole(summary.unreportedUseVehicleCount);
  const reporting = Math.max(0, whole(summary.telemetryVehicleCount) - unreported);
  const fills = whole(summary.sensorFillCount);
  const readTrucks = whole(summary.sensorFillVehicleCount);
  const loggedTrucks = whole(summary.loggedVehicleCount);
  const low = whole(summary.lowTankCount);
  const fresh = whole(summary.freshLiveVehicleCount);

  return [
    {
      key: 'used',
      label: 'DEF used',
      value:
        reporting && known(summary.totalTelemetryConsumedLitres)
          ? litres(summary.totalTelemetryConsumedLitres)
          : DASH,
      tone: unreported ? 'orange' : undefined,
      note: lines(
        reporting ? counted(reporting, 'truck', 'trucks') : 'no reading in these dates',
        unreported ? `${formatNum(unreported)} not reporting` : null,
      ).join(' · '),
      hint: 'AdBlue the engines used, from each truck’s own DEF use counter. A truck whose counter stays at 0 while it burns diesel is left out, not counted as 0 L.',
    },
    {
      key: 'fills',
      label: 'Sensor fills',
      value: known(summary.totalSensorFillLitres) ? litres(summary.totalSensorFillLitres) : DASH,
      note: readTrucks
        ? `${counted(fills, 'fill', 'fills')} · ${counted(readTrucks, 'truck', 'trucks')} read`
        : 'no tank reading in these dates',
      hint: 'AdBlue the DEF tank sensors saw going in. A fill the sensor did not see is not counted.',
    },
    {
      key: 'logged',
      label: 'Logged manually',
      value: loggedTrucks ? litres(summary.totalRecordedLitres) : DASH,
      note: loggedTrucks
        ? lines(
            counted(loggedTrucks, 'truck', 'trucks'),
            summary.totalRecordedAmount > 0 ? formatINR(summary.totalRecordedAmount) : null,
          ).join(' · ')
        : 'none in these dates',
      hint: 'AdBlue top-ups people entered. A separate source: it is never added to the sensor fills.',
    },
    {
      key: 'low',
      label: 'Tank low',
      value: fresh ? formatNum(low) : DASH,
      tone: low ? 'red' : undefined,
      note: fresh
        ? `of ${counted(fresh, 'truck', 'trucks')} with a fresh level`
        : 'no tank level in the last 24 hours',
      hint: `Trucks whose DEF tank is under ${lowPercent}% on a reading from the last 24 hours.`,
    },
  ];
}

/**
 * The note under the filters: how fresh the readings are, and which columns
 * are empty for a reason. Null before the first answer.
 * @returns {{ reading: { text: string, warn: boolean }|null, gaps: string[] }|null}
 */
export function adblueNote(meta, summary, now = Date.now()) {
  if (!meta) return null;
  let reading = null;
  if ('dataAsOf' in meta) {
    const at = meta.dataAsOf ? new Date(meta.dataAsOf).getTime() : NaN;
    if (Number.isNaN(at)) {
      reading = { text: 'No DEF reading for these trucks in these dates.', warn: true };
    } else {
      const old = now - at > DAY_MS;
      reading = {
        text: `Latest DEF reading: ${humanDateTime(meta.dataAsOf)}${
          old ? '. No truck has sent one since.' : '.'
        }`,
        warn: old,
      };
    }
  }
  const gaps = [];
  if (sendsSensorFills(summary)) {
    const unreported = whole(summary.unreportedUseVehicleCount);
    if (unreported) {
      gaps.push(
        `${counted(unreported, 'truck does', 'trucks do')} not report DEF use, so DEF used is blank for ${
          unreported === 1 ? 'it' : 'them'
        }.`,
      );
    }
    if (!whole(summary.loggedVehicleCount)) {
      gaps.push('No AdBlue top-up is logged in these dates.');
    }
  }
  return reading || gaps.length ? { reading, gaps } : null;
}

const SENSOR_FILL_EXPORT_KEYS = new Set([
  'sensorFillLitres',
  'sensorFillCount',
  'lastSensorFillAt',
]);

const EXPORT_COLUMNS = [
  { key: 'registrationNumber', label: 'Truck' },
  { key: 'model', label: 'Model' },
  { key: 'usedLitres', label: 'DEF used (L)', type: 'number' },
  { key: 'sensorFillLitres', label: 'Sensor fills (L)', type: 'number' },
  { key: 'sensorFillCount', label: 'Sensor fills', type: 'number' },
  { key: 'lastSensorFillAt', label: 'Last sensor fill', type: 'date' },
  { key: 'loggedLitres', label: 'Logged manually (L)', type: 'number' },
  { key: 'loggedCount', label: 'Top-ups logged', type: 'number' },
  { key: 'loggedAmount', label: 'Logged amount (₹)', type: 'currency' },
  { key: 'tankPercent', label: 'Tank now (%)', type: 'number' },
  { key: 'tankLitres', label: 'Tank now (L)', type: 'number' },
  { key: 'lastSyncedAt', label: 'Last reading', type: 'date' },
  { key: 'status', label: 'Status' },
];

/** The sheet's columns; the sensor-fill ones only when the server sends them. */
export const adblueExportColumns = (withSensorFills) =>
  withSensorFills
    ? EXPORT_COLUMNS
    : EXPORT_COLUMNS.filter((column) => !SENSOR_FILL_EXPORT_KEYS.has(column.key));

/** One truck as the sheet shows it: the same values as the table, blank where the table has a dash. */
export function adblueExportRow(row, lowPercent = DEFAULT_LOW_PERCENT) {
  const logged = whole(row.additionCount) > 0;
  return {
    registrationNumber: row.registrationNumber,
    model: named(row.model) ? row.model : null,
    usedLitres: defUseNotReported(row) ? null : (row.telemetryConsumedLitres ?? null),
    sensorFillLitres: row.sensorFillLitres ?? null,
    sensorFillCount: known(row.sensorFillLitres) ? whole(row.sensorFillCount) : null,
    lastSensorFillAt: row.lastSensorFillAt || null,
    loggedLitres: logged ? row.recordedLitres : null,
    loggedCount: logged ? row.additionCount : null,
    loggedAmount: logged && row.recordedAmount > 0 ? row.recordedAmount : null,
    tankPercent: known(row.currentDefLevel) ? Math.round(row.currentDefLevel) : null,
    tankLitres: row.currentDefLitres ?? null,
    lastSyncedAt: row.lastSyncedAt || null,
    status: statusOf(row, lowPercent).label,
  };
}
