import { reportDataAge } from '../../../lib/reportFreshness';
import { label as vocabularyLabel } from '../../../lib/vocabulary';
import { formatDateIST } from '../../../utils/dateUtils';
import { formatINR, formatNum } from '../../../utils/formatters';
import { fillExplanation } from '../../Mileage/fillExplanations';
import { humanDateTime } from '../../Mileage/mileageDates';
import { ODOMETER_SOURCE } from '../../Mileage/refuelRows';
import { enT } from '../copy';
import { daysAgoText } from './reportWords';

/**
 * Pure model of the Diesel Report: the KPI strip and the one-line note, built
 * from the `meta` of GET /api/fuel-logs/unified, and the text of every table
 * cell, built from a fill as `mapUnifiedRow` gives it.
 *
 * What the tank sensors measured and what the bills say are two sources. They
 * are shown as two figures and never added together. A cell with no value is a
 * dash whose tooltip says why, never 0.
 *
 * Every function that returns words takes `t` (the report's useCopy words) as
 * its last argument and falls back to English, which is what a downloaded
 * sheet and the unit tests read.
 */

export const DIESEL_PAGE_SIZE = 25;
export const ALL_FILLS = 'all';

const DASH = '—';
const known = (v) => typeof v === 'number' && Number.isFinite(v);
const whole = (v) => (known(v) ? v : 0);
const litres = (v) => `${formatNum(Math.round(v))} L`;
/** "3 fills": the count grouped the Indian way, in the `…One`/`…Many` wording. */
const count = (t, key, n) => t(`${key}${n === 1 ? 'One' : 'Many'}`, { n: formatNum(n) });

/** A server that totals sensor and bill litres apart (older ones send neither). */
export const feedHasLitreTotals = (meta) => Boolean(meta) && known(meta.sensorLitres);

/** The KPI strip of a server that has no litre totals yet. */
function countKpis(meta, t) {
  const verified = whole(meta.verified);
  const flagged = whole(meta.flagged);
  const unverified = whole(meta.unverified);
  const fills = verified + flagged + unverified + whole(meta.slipOnly);
  return [
    {
      key: 'fills',
      label: t('dslKpiFills'),
      value: formatNum(fills),
      note: t('dslKpiWithBill', { n: formatNum(verified) }),
      hint: t('dslKpiFillsHint'),
    },
    {
      key: 'spend',
      label: t('kpiFuelSpend'),
      value: formatINR(meta.totalSpendInr),
      note: t('dslKpiFromAmounts'),
      hint: t('dslKpiSpendHint'),
    },
    {
      key: 'check',
      label: t('dslKpiToCheck'),
      value: formatNum(flagged),
      tone: 'orange',
      note: t('dslKpiDisagree'),
      hint: t('dslKpiCheckHint'),
    },
    {
      key: 'noBill',
      label: t('dslKpiMissing'),
      value: formatNum(unverified),
      tone: 'red',
      note: t('dslKpiRoseNoBill'),
      hint: t('dslKpiMissingHint'),
    },
  ];
}

export function dieselKpis(meta, t = enT) {
  if (!meta) return null;
  if (!feedHasLitreTotals(meta)) return countKpis(meta, t);

  const sensorFills = whole(meta.sensorFills);
  const bills = whole(meta.bills);
  const open = whole(meta.unverified);
  const closed = whole(meta.closedNoSlip);
  const flagged = whole(meta.flagged);
  const noBillParts = [
    open ? t('dslKpiToCheckN', { n: formatNum(open) }) : null,
    closed ? t('dslKpiClosedN', { n: formatNum(closed) }) : null,
  ].filter(Boolean);

  return [
    {
      key: 'tank',
      label: t('dslKpiTank'),
      value: sensorFills ? litres(meta.sensorLitres) : DASH,
      note: sensorFills ? count(t, 'fill', sensorFills) : t('noTankReadingDates'),
      hint: t('dslKpiTankHint'),
    },
    {
      key: 'bills',
      label: t('dslKpiBills'),
      value: bills ? litres(meta.billedLitres) : DASH,
      note: bills ? count(t, 'bill', bills) : t('dslKpiNoBills'),
      hint: t('dslKpiBillsHint'),
    },
    {
      key: 'noBill',
      label: t('dslKpiNoBill'),
      value: sensorFills ? litres(whole(meta.unbilledSensorLitres)) : DASH,
      tone: open ? 'red' : undefined,
      note: sensorFills ? noBillParts.join(' · ') || t('dslKpiEveryBill') : t('noTankReadingDates'),
      hint: t('dslKpiNoBillHint'),
    },
    {
      key: 'check',
      label: t('dslKpiToCheck'),
      value: formatNum(flagged),
      tone: flagged ? 'orange' : undefined,
      note: t('dslKpiDisagree'),
      hint: t('dslKpiCheckHint'),
    },
  ];
}

/**
 * The note under the filters: how far behind the bills are, and what the list
 * leaves out. Null when the server says neither.
 * @returns {{ bills: { text: string, warn: boolean }|null, leftOut: string|null }|null}
 */
export function dieselNote(meta, now = Date.now(), t = enT) {
  if (!meta) return null;
  let bills = null;
  if ('latestBillAt' in meta) {
    const age = reportDataAge(meta.latestBillAt, now);
    if (age.level === 'none') {
      bills = { text: t('dslNoBillYet'), warn: true };
    } else {
      const stale = age.level === 'stale';
      bills = {
        text: [
          t('latestBill', {
            date: formatDateIST(meta.latestBillAt),
            ago: daysAgoText(age.days, t),
          }),
          stale ? t('dslAfterIt') : null,
        ]
          .filter(Boolean)
          .join(' '),
        warn: stale,
      };
    }
  }
  const rises = whole(meta.unconfirmedRises);
  const leftOut = rises ? count(t, 'dslRises', rises) : null;
  return bills || leftOut ? { bills, leftOut } : null;
}

/** A no-bill fill that is closed is done with: it is not a bill to chase. */
export const closedWithoutBill = (row) => Boolean(row.raw?.closed) && row.result === 'BILL_MISSING';

// Why a fill with no bill is no longer one to chase (the feed's `closedBy`).
const CLOSED_REASON = {
  ALERT: 'dslClosedAlert',
  PHOTO: 'dslClosedPhoto',
  SLIP: 'dslClosedSlip',
  PERIOD: 'dslClosedPeriod',
};

// The feed's `result` values in the Reports words. English matches the product
// vocabulary (lib/vocabulary, group "refuel"); a unit test holds the two together.
export const RESULT_KEY = {
  BILL_MATCHES: 'dslChipMatches',
  BILL_TOO_HIGH: 'dslChipTooHigh',
  BILL_TOO_LOW: 'dslChipTooLow',
  BILL_MISSING: 'dslChipMissing',
  NO_TANK_READING: 'dslChipNoTank',
  COMPARISON_UNAVAILABLE: 'dslChipUnavailable',
  GAUGE_JUMP: 'dslChipGaugeJump',
};

// The one sentence behind each result. English matches the Mileage hub's
// fillExplanation; the same unit test holds the two together.
export const RESULT_WHY_KEY = {
  COMPARISON_UNAVAILABLE: 'dslWhyUnavailable',
  GAUGE_JUMP: 'dslWhyGaugeJump',
  NO_TANK_READING: 'dslWhyNoTank',
  BILL_MISSING: 'dslWhyMissing',
  BILL_MATCHES: 'dslWhyMatches',
  BILL_TOO_HIGH: 'dslWhyTooHigh',
  BILL_TOO_LOW: 'dslWhyTooLow',
};

/** The fill's result in words, or null when it has none. */
export const resultLabel = (row, t = enT) => {
  if (closedWithoutBill(row)) return t('dslClosedNoBill');
  if (!row.result) return null;
  return RESULT_KEY[row.result]
    ? t(RESULT_KEY[row.result])
    : vocabularyLabel('refuel', row.result, null);
};

// The feed's `status` values. "All fills" holds every row but the gauge jumps,
// the closed fills included, so its count is the list's own total.
const RESULTS = [
  {
    value: ALL_FILLS,
    key: 'dslResAll',
    count: (m) =>
      whole(m.verified) +
      whole(m.flagged) +
      whole(m.unverified) +
      whole(m.closedNoSlip) +
      whole(m.slipOnly) +
      whole(m.unassessed),
  },
  { value: 'verified', key: 'dslResVerified', count: (m) => whole(m.verified) },
  { value: 'flagged', key: 'dslResFlagged', count: (m) => whole(m.flagged) },
  { value: 'unverified', key: 'dslResUnverified', count: (m) => whole(m.unverified) },
  { value: 'closed', key: 'dslClosedNoBill', count: (m) => whole(m.closedNoSlip) },
  { value: 'slip_only', key: 'dslResSlipOnly', count: (m) => whole(m.slipOnly) },
  { value: 'unassessed', key: 'dslResUnassessed', count: (m) => whole(m.unassessed) },
  // A gauge jump is never in "All fills" or any total; it is listed only when asked for.
  { value: 'sensor_glitch', key: 'dslResGlitch', count: (m) => whole(m.sensorGlitch) },
];

/** How many fills "All fills" holds for this answer. */
export const allFillsCount = (meta) => (meta ? RESULTS[0].count(meta) : 0);

/** The "Result" filter: every result the list can be narrowed to, with its count. */
export function resultOptions(meta, t = enT) {
  return RESULTS.map((result) => ({
    value: result.value,
    label: meta ? `${t(result.key)} (${formatNum(result.count(meta))})` : t(result.key),
  }));
}

const cell = (text, details = [], flags = {}) => ({
  text,
  details: details.filter(Boolean),
  ...flags,
});
const missing = (...details) => cell(DASH, details, { missing: true });
const oneDecimal = (v) => `${formatNum(v, { decimals: 1 })} L`;
const wholeLitres = (v) => formatNum(Math.round(v));
// Always two decimals, so a column of rates lines up.
const rupeesPerLitre = (v) =>
  v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function truckCell(row, t = enT) {
  if (!row.vehicleNo) return missing(t('dslNoTruck'));
  return cell(row.vehicleNo, [row.model || t('modelMissing')]);
}

export function whenCell(row, t = enT) {
  const when = row.at ? humanDateTime(row.at) : null;
  if (!when) return missing(t('dslNoTime'));
  return cell(when, [row.slipLitres != null ? t('dslTimeBill') : t('dslTimeSensor')]);
}

export function tankCell(row, t = enT) {
  if (row.result === 'GAUGE_JUMP') {
    return cell(
      '0',
      [
        t('dslGaugeJump'),
        known(row.rawLitres) ? t('dslGaugeJumped', { litres: oneDecimal(row.rawLitres) }) : null,
      ],
      { muted: true },
    );
  }
  if (!known(row.sensorLitres)) {
    return missing(t('dslNoTankReading'), t('dslSensorOffline'));
  }
  return cell(wholeLitres(row.sensorLitres), [
    known(row.rawLitres) ? t('dslGaugeRose', { litres: oneDecimal(row.rawLitres) }) : null,
    row.gainBills > 0 ? count(t, 'dslCorrected', row.gainBills) : t('dslCorrectedFleet'),
    known(row.bandL) ? t('dslNormalError', { litres: oneDecimal(row.bandL) }) : null,
  ]);
}

export function billCell(row, t = enT) {
  if (!known(row.slipLitres)) return missing(t('dslNoBillLogged'));
  return cell(wholeLitres(row.slipLitres), [
    t('dslWritten', { litres: oneDecimal(row.slipLitres) }),
    row.channel === 'WHATSAPP' ? t('dslWhatsapp') : null,
    row.acceptedBy === 'AUTO' ? t('dslAuto') : row.acceptedBy === 'PERSON' ? t('dslPerson') : null,
  ]);
}

const NO_GAP_REASON = {
  BILL_MISSING: 'dslNoGapBillMissing',
  NO_TANK_READING: 'dslNoGapNoTank',
  COMPARISON_UNAVAILABLE: 'dslNoGapUnavailable',
  GAUGE_JUMP: 'dslNoGapGaugeJump',
};

/** Tank litres minus bill litres, or null when the two cannot be compared. */
export function tankMinusBill(row) {
  const comparable =
    known(row.sensorLitres) &&
    known(row.slipLitres) &&
    known(row.billVarianceL) &&
    row.result !== 'COMPARISON_UNAVAILABLE' &&
    row.result !== 'GAUGE_JUMP';
  return comparable ? row.billVarianceL : null;
}

export function gapCell(row, t = enT) {
  const difference = tankMinusBill(row);
  if (difference == null) {
    return missing(t(NO_GAP_REASON[row.result] || 'dslNoGapOther'));
  }
  const gap = Math.round(difference);
  const text = gap > 0 ? `+${formatNum(gap)}` : gap < 0 ? `−${formatNum(-gap)}` : '0';
  return cell(
    text,
    [
      t('dslGapHow', { tank: oneDecimal(row.sensorLitres), bill: oneDecimal(row.slipLitres) }),
      known(row.billToleranceL)
        ? t('dslUsualGap', { litres: oneDecimal(row.billToleranceL) })
        : null,
      row.status === 'FLAGGED' ? t('dslOutside') : null,
    ],
    { warn: row.status === 'FLAGGED' },
  );
}

/** What the result chip's tooltip says. */
export function resultDetails(row, t = enT) {
  const explanation = fillExplanation(row);
  const why = RESULT_WHY_KEY[row.result];
  return [
    explanation ? (why ? t(why) : explanation.text) : t('dslNoResult'),
    closedWithoutBill(row) ? t(CLOSED_REASON[row.raw.closedBy] || CLOSED_REASON.PERIOD) : null,
  ].filter(Boolean);
}

export function pumpCell(row, t = enT) {
  if (!row.location) {
    return missing(t('dslNoPump'));
  }
  return cell(row.location, [
    row.pumpNameSource === 'SAVED' ? t('dslPumpSaved') : t('dslPumpBill'),
    row.billLocation && row.billLocation !== row.location
      ? t('dslOnBill', { name: row.billLocation })
      : null,
  ]);
}

export function driverCell(row, t = enT) {
  const name = row.raw?.slip?.driverName || null;
  if (name) return cell(name, [t('dslDriverOnBill')]);
  return missing(known(row.slipLitres) ? t('dslNoDriverOnBill') : t('dslNoBillNoDriver'));
}

export function rateCell(row, t = enT) {
  if (!known(row.rate?.value)) {
    return missing(known(row.slipLitres) ? t('dslNoRate') : t('dslNoBillShort'));
  }
  return cell(rupeesPerLitre(row.rate.value), [
    row.rate.provenance === 'CALCULATED' ? t('dslRateCalc') : t('dslRateWritten'),
  ]);
}

export function amountCell(row, t = enT) {
  if (!known(row.totalAmount)) {
    return missing(known(row.slipLitres) ? t('dslNoAmount') : t('dslNoBillShort'));
  }
  const written = row.raw?.slip?.totalAmount;
  return cell(formatINR(row.totalAmount), [
    written != null && written !== '' ? t('dslAmountWritten') : t('dslAmountCalc'),
  ]);
}

// Where an odometer reading came from (the feed's `odometerSource`).
const ODOMETER_FROM = { FLEETEDGE: 'dslOdoTracker', OCR: 'dslOdoPhoto' };

export function odometerCell(row, t = enT) {
  if (!known(row.odometer)) return missing(t('dslNoOdo'));
  const source = row.odometerSource ? ODOMETER_SOURCE[row.odometerSource] : null;
  return cell(formatNum(Math.round(row.odometer)), [
    ODOMETER_FROM[row.odometerSource]
      ? t(ODOMETER_FROM[row.odometerSource])
      : source
        ? `From: ${source.toLowerCase()}`
        : t('dslOdoTyped'),
  ]);
}

/** Rate, amount and driver come off a bill: with none on the page they are left out. */
export const pageHasBill = (rows) => rows.some((row) => known(row.slipLitres));
