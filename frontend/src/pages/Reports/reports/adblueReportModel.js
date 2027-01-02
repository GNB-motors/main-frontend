import { formatINR, formatNum } from '../../../utils/formatters';
import { humanDateTime } from '../../Mileage/mileageDates';
import { enT } from '../copy';
import { sinceText } from './reportWords';

/**
 * Pure model of the AdBlue Report: the KPI strip, the one-line note and the
 * text of every table cell, built from GET /api/adblue-logs/comparison.
 *
 * Three figures sit side by side and are never added together or subtracted:
 * what the engine's DEF counter says was used, what the DEF tank sensor saw
 * going in, and what people logged by hand. A figure with no reading is a dash
 * whose tooltip says why, never 0.
 *
 * Every function that returns words takes `t` (the report's useCopy words) as
 * its last argument and falls back to English, which is what a downloaded
 * sheet and the unit tests read.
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
/** "3 trucks": the count grouped the Indian way, in the `…One`/`…Many` wording. */
const count = (t, key, n) => t(`${key}${n === 1 ? 'One' : 'Many'}`, { n: formatNum(n) });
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

export function truckCell(row, t = enT) {
  return {
    text: row.registrationNumber || DASH,
    details: [named(row.model) ? t('adbModel', { model: row.model }) : t('modelMissing')],
  };
}

export function usedCell(row, t = enT) {
  const used = row.telemetryConsumedLitres;
  if (!known(used)) return missing(t('adbNoUse'));
  if (defUseNotReported(row)) {
    return missing(t('adbCounterSilent'), t('adbMissingNotZero'));
  }
  const hours = row.telemetryHours ? t('adbHours', { n: formatNum(row.telemetryHours) }) : null;
  if (used === 0) {
    return {
      text: '0',
      muted: true,
      details: lines(
        t('adbCounterZero'),
        row.defUseReported === null ? t('adbTooLittle') : null,
        hours,
      ),
    };
  }
  return { text: one(used), details: lines(t('adbFromCounter'), hours) };
}

export function fillsCell(row, t = enT) {
  const filled = row.sensorFillLitres;
  if (!known(filled)) {
    return missing(t('adbNoTankReadings'));
  }
  const partial = row.sensorFillsFrom
    ? t('adbReadingsStart', { when: humanDateTime(row.sensorFillsFrom) })
    : null;
  const fills = whole(row.sensorFillCount);
  if (!fills) {
    return {
      text: '0',
      muted: true,
      warn: Boolean(partial),
      details: lines(t('adbNoFillSeen'), partial),
    };
  }
  return {
    text: one(filled),
    warn: Boolean(partial),
    details: lines(
      count(t, 'adbFillsSeen', fills),
      row.lastSensorFillAt ? t('adbLastFill', { when: humanDateTime(row.lastSensorFillAt) }) : null,
      partial,
    ),
  };
}

export function loggedCell(row, t = enT) {
  const topUps = whole(row.additionCount);
  if (!topUps) return missing(t('adbNoTopUp'));
  return {
    text: one(row.recordedLitres),
    details: lines(
      count(t, 'adbTopUps', topUps),
      row.recordedAmount > 0
        ? t('adbPaid', { amount: formatINR(row.recordedAmount) })
        : t('adbNoAmount'),
      row.lastAdditionAt ? t('adbLastLogged', { when: humanDateTime(row.lastAdditionAt) }) : null,
    ),
  };
}

export function tankCell(row, lowPercent = DEFAULT_LOW_PERCENT, t = enT) {
  const level = row.currentDefLevel;
  if (!known(level)) return missing(t('adbNoLevel'));
  const hasLitres = known(row.currentDefLitres);
  const low = isTankLow(row, lowPercent) === true;
  const stale = !row.isFresh;
  return {
    text: `${formatNum(Math.round(level))}%${hasLitres ? ` · ${litres(row.currentDefLitres)}` : ''}`,
    bad: low,
    warn: stale,
    details: lines(
      row.lastSyncedAt ? t('adbRead', { when: humanDateTime(row.lastSyncedAt) }) : null,
      stale ? t('adbOlder') : null,
      low ? t('adbUnder', { pct: lowPercent }) : null,
      hasLitres ? null : t('adbNoTankSize'),
    ),
  };
}

export function readingCell(row, now = Date.now(), t = enT) {
  if (!row.lastSyncedAt) return missing(t('adbNoLevel30'));
  return {
    text: sinceText(row.lastSyncedAt, now, t),
    warn: !row.isFresh,
    details: lines(humanDateTime(row.lastSyncedAt), row.isFresh ? null : t('adbOlderShort')),
  };
}

/**
 * The state of the tank reading, in the owner's words. The server's own reason
 * text is not shown: it names the telematics provider.
 * @returns {{ label: string, tone: 'ok'|'caution'|'critical'|'inert', details: string[] }}
 */
export function statusOf(row, lowPercent = DEFAULT_LOW_PERCENT, t = enT) {
  if (isTankLow(row, lowPercent) === true) {
    return {
      label: t('adbStLow'),
      tone: 'critical',
      details: [t('adbStLowWhy', { pct: lowPercent })],
    };
  }
  if (row.status === 'REVIEW') {
    return {
      label: t('adbStCheck'),
      tone: 'caution',
      details: [t('adbStCheckWhy'), t('adbStCheckNote')],
    };
  }
  if (row.status === 'STALE') {
    return { label: t('adbStOld'), tone: 'caution', details: [t('adbStOldWhy')] };
  }
  if (row.status === 'NO_DATA') {
    return { label: t('adbStNone'), tone: 'inert', details: [t('adbStNoneWhy')] };
  }
  if (!known(row.currentDefLevel)) {
    return { label: t('adbStNoLevel'), tone: 'inert', details: [t('adbStNoLevelWhy')] };
  }
  return { label: t('ok'), tone: 'ok', details: [t('adbStOkWhy', { pct: lowPercent })] };
}

/** The KPI strip of a server that sends no sensor fills yet. */
function legacyKpis(summary, t) {
  const review = whole(summary.reviewCount);
  return [
    {
      key: 'used',
      label: t('adbKpiUsed'),
      value: known(summary.totalTelemetryConsumedLitres)
        ? litres(summary.totalTelemetryConsumedLitres)
        : DASH,
      note: t('adbKpiFromCounters'),
      hint: t('adbKpiUsedHintOld'),
    },
    {
      key: 'logged',
      label: t('adbKpiLogged'),
      value: summary.totalRecordedLitres > 0 ? litres(summary.totalRecordedLitres) : DASH,
      note: summary.totalRecordedLitres > 0 ? t('adbKpiByHand') : t('adbKpiNoTopUp'),
      hint: t('adbKpiLoggedHintOld'),
    },
    {
      key: 'level',
      label: t('adbKpiLevel'),
      value: known(summary.averageCurrentDefLevel)
        ? `${formatNum(Math.round(summary.averageCurrentDefLevel))}%`
        : DASH,
      note: t('adbKpiAcross', {
        trucks: count(t, 'truck', whole(summary.freshLiveVehicleCount)),
      }),
      hint: t('adbKpiLevelHint'),
    },
    {
      key: 'check',
      label: t('adbKpiToCheck'),
      value: formatNum(review),
      tone: review ? 'orange' : undefined,
      note: t('adbKpiLowOrDisagree'),
      hint: t('adbKpiCheckHint'),
    },
  ];
}

export function adblueKpis(summary, methodology, t = enT) {
  if (!summary) return null;
  if (!sendsSensorFills(summary)) return legacyKpis(summary, t);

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
      label: t('adbKpiUsed'),
      value:
        reporting && known(summary.totalTelemetryConsumedLitres)
          ? litres(summary.totalTelemetryConsumedLitres)
          : DASH,
      tone: unreported ? 'orange' : undefined,
      note: lines(
        reporting ? count(t, 'truck', reporting) : t('adbKpiNoReading'),
        unreported ? t('adbKpiNotReporting', { n: formatNum(unreported) }) : null,
      ).join(' · '),
      hint: t('adbKpiUsedHint'),
    },
    {
      key: 'fills',
      label: t('adbKpiFills'),
      value: known(summary.totalSensorFillLitres) ? litres(summary.totalSensorFillLitres) : DASH,
      note: readTrucks
        ? t('adbKpiFillsNote', {
            fills: count(t, 'fill', fills),
            trucks: count(t, 'truck', readTrucks),
          })
        : t('noTankReadingDates'),
      hint: t('adbKpiFillsHint'),
    },
    {
      key: 'logged',
      label: t('adbKpiLogged'),
      value: loggedTrucks ? litres(summary.totalRecordedLitres) : DASH,
      note: loggedTrucks
        ? lines(
            count(t, 'truck', loggedTrucks),
            summary.totalRecordedAmount > 0 ? formatINR(summary.totalRecordedAmount) : null,
          ).join(' · ')
        : t('adbKpiNone'),
      hint: t('adbKpiLoggedHint'),
    },
    {
      key: 'low',
      label: t('adbStLow'),
      value: fresh ? formatNum(low) : DASH,
      tone: low ? 'red' : undefined,
      note: fresh ? t('adbKpiOfFresh', { trucks: count(t, 'truck', fresh) }) : t('adbKpiNoLevel24'),
      hint: t('adbKpiLowHint', { pct: lowPercent }),
    },
  ];
}

/**
 * The note under the filters: how fresh the readings are, and which columns
 * are empty for a reason. Null before the first answer.
 * @returns {{ reading: { text: string, warn: boolean }|null, gaps: string[] }|null}
 */
export function adblueNote(meta, summary, now = Date.now(), t = enT) {
  if (!meta) return null;
  let reading = null;
  if ('dataAsOf' in meta) {
    const at = meta.dataAsOf ? new Date(meta.dataAsOf).getTime() : NaN;
    if (Number.isNaN(at)) {
      reading = { text: t('adbNoteNone'), warn: true };
    } else {
      const old = now - at > DAY_MS;
      reading = {
        text: t(old ? 'adbNoteLatestOld' : 'adbNoteLatest', {
          when: humanDateTime(meta.dataAsOf),
        }),
        warn: old,
      };
    }
  }
  const gaps = [];
  if (sendsSensorFills(summary)) {
    const unreported = whole(summary.unreportedUseVehicleCount);
    if (unreported) gaps.push(count(t, 'adbGap', unreported));
    if (!whole(summary.loggedVehicleCount)) gaps.push(t('adbGapNoTopUp'));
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

/**
 * One truck as the sheet shows it: the same values as the table, blank where
 * the table has a dash. A sheet is English, so the status is not translated.
 */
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
