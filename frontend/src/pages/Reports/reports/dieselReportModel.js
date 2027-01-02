import { daysAgoLabel, reportDataAge } from '../../../lib/reportFreshness';
import { label as vocabularyLabel } from '../../../lib/vocabulary';
import { formatDateIST } from '../../../utils/dateUtils';
import { formatINR, formatNum } from '../../../utils/formatters';
import { fillExplanation } from '../../Mileage/fillExplanations';
import { humanDateTime } from '../../Mileage/mileageDates';
import { ODOMETER_SOURCE } from '../../Mileage/refuelRows';

/**
 * Pure model of the Diesel Report: the KPI strip and the one-line note, built
 * from the `meta` of GET /api/fuel-logs/unified, and the text of every table
 * cell, built from a fill as `mapUnifiedRow` gives it.
 *
 * What the tank sensors measured and what the bills say are two sources. They
 * are shown as two figures and never added together. A cell with no value is a
 * dash whose tooltip says why, never 0.
 */

export const DIESEL_PAGE_SIZE = 25;
export const ALL_FILLS = 'all';

const DASH = '—';
const known = (v) => typeof v === 'number' && Number.isFinite(v);
const whole = (v) => (known(v) ? v : 0);
const litres = (v) => `${formatNum(Math.round(v))} L`;
const counted = (n, one, many) => `${formatNum(n)} ${n === 1 ? one : many}`;

/** A server that totals sensor and bill litres apart (older ones send neither). */
export const feedHasLitreTotals = (meta) => Boolean(meta) && known(meta.sensorLitres);

/** The KPI strip of a server that has no litre totals yet. */
function countKpis(meta) {
  const verified = whole(meta.verified);
  const flagged = whole(meta.flagged);
  const unverified = whole(meta.unverified);
  const fills = verified + flagged + unverified + whole(meta.slipOnly);
  return [
    {
      key: 'fills',
      label: 'Fills',
      value: formatNum(fills),
      note: `${formatNum(verified)} with a matching bill`,
      hint: 'Every fill in these dates: from a bill, from the tank sensor, or both.',
    },
    {
      key: 'spend',
      label: 'Fuel spend',
      value: formatINR(meta.totalSpendInr),
      note: 'from bill amounts',
      hint: 'The amounts written on the bills. A bill with no amount adds nothing.',
    },
    {
      key: 'check',
      label: 'Bills to check',
      value: formatNum(flagged),
      tone: 'orange',
      note: 'bill and tank disagree',
      hint: 'The bill and the tank reading are further apart than this truck’s usual spread.',
    },
    {
      key: 'noBill',
      label: 'Bills missing',
      value: formatNum(unverified),
      tone: 'red',
      note: 'tank rose, no bill logged',
      hint: 'The tank sensor saw diesel go in and no bill is logged for it.',
    },
  ];
}

export function dieselKpis(meta) {
  if (!meta) return null;
  if (!feedHasLitreTotals(meta)) return countKpis(meta);

  const sensorFills = whole(meta.sensorFills);
  const bills = whole(meta.bills);
  const open = whole(meta.unverified);
  const closed = whole(meta.closedNoSlip);
  const flagged = whole(meta.flagged);
  const noBillParts = [
    open ? `${formatNum(open)} to check` : null,
    closed ? `${formatNum(closed)} closed` : null,
  ].filter(Boolean);

  return [
    {
      key: 'tank',
      label: 'In tank (sensor)',
      value: sensorFills ? litres(meta.sensorLitres) : DASH,
      note: sensorFills ? counted(sensorFills, 'fill', 'fills') : 'no tank reading in these dates',
      hint: 'Diesel the tank sensors measured going in, over every fill in these dates. A gauge jump that was not a refuel is not counted.',
    },
    {
      key: 'bills',
      label: 'On bills',
      value: bills ? litres(meta.billedLitres) : DASH,
      note: bills ? counted(bills, 'bill', 'bills') : 'no bill in these dates',
      hint: 'Litres written on the fuel bills logged for these dates. This is a separate source: it is not added to the tank figure.',
    },
    {
      key: 'noBill',
      label: 'No bill',
      value: sensorFills ? litres(whole(meta.unbilledSensorLitres)) : DASH,
      tone: open ? 'red' : undefined,
      note: sensorFills
        ? noBillParts.join(' · ') || 'every fill has a bill'
        : 'no tank reading in these dates',
      hint: 'Diesel the sensors saw go into a tank with no bill logged for it. “Closed” fills are no longer chased: the truck’s own refuel alert confirmed them, or the office closed the period.',
    },
    {
      key: 'check',
      label: 'Bills to check',
      value: formatNum(flagged),
      tone: flagged ? 'orange' : undefined,
      note: 'bill and tank disagree',
      hint: 'The bill and the tank reading are further apart than this truck’s usual spread.',
    },
  ];
}

/**
 * The note under the filters: how far behind the bills are, and what the list
 * leaves out. Null when the server says neither.
 * @returns {{ bills: { text: string, warn: boolean }|null, leftOut: string|null }|null}
 */
export function dieselNote(meta, now = Date.now()) {
  if (!meta) return null;
  let bills = null;
  if ('latestBillAt' in meta) {
    const age = reportDataAge(meta.latestBillAt, now);
    if (age.level === 'none') {
      bills = { text: 'No diesel bill has been logged yet.', warn: true };
    } else {
      const stale = age.level === 'stale';
      bills = {
        text: `Latest fuel bill: ${formatDateIST(meta.latestBillAt)} (${daysAgoLabel(age.days)}).${
          stale ? ' Fills after it have no bill to compare with yet.' : ''
        }`,
        warn: stale,
      };
    }
  }
  const rises = whole(meta.unconfirmedRises);
  const leftOut = rises
    ? `${counted(rises, 'tank rise', 'tank rises')} not confirmed as ${
        rises === 1 ? 'a refuel is' : 'refuels are'
      } left out.`
    : null;
  return bills || leftOut ? { bills, leftOut } : null;
}

/** A no-bill fill that is closed is done with: it is not a bill to chase. */
export const CLOSED_NO_BILL = 'No bill · closed';
export const closedWithoutBill = (row) => Boolean(row.raw?.closed) && row.result === 'BILL_MISSING';

// Why a fill with no bill is no longer one to chase (the feed's `closedBy`).
const CLOSED_REASON = {
  ALERT: 'Closed: the truck’s own refuel alert confirmed this fill',
  PHOTO: 'Closed: a bill photo is attached to this fill',
  SLIP: 'Closed: a bill is linked to this fill',
  PERIOD: 'Closed: the office closed this period',
};

/** The fill's result in words, or null when it has none. */
export const resultLabel = (row) =>
  closedWithoutBill(row)
    ? CLOSED_NO_BILL
    : row.result
      ? vocabularyLabel('refuel', row.result, null)
      : null;

// The feed's `status` values. "All fills" holds every row but the gauge jumps,
// the closed fills included, so its count is the list's own total.
const RESULTS = [
  {
    value: ALL_FILLS,
    label: 'All fills',
    count: (m) =>
      whole(m.verified) +
      whole(m.flagged) +
      whole(m.unverified) +
      whole(m.closedNoSlip) +
      whole(m.slipOnly) +
      whole(m.unassessed),
  },
  { value: 'verified', label: 'Bill matches', count: (m) => whole(m.verified) },
  { value: 'flagged', label: 'Needs checking', count: (m) => whole(m.flagged) },
  { value: 'unverified', label: 'Bill missing', count: (m) => whole(m.unverified) },
  { value: 'closed', label: CLOSED_NO_BILL, count: (m) => whole(m.closedNoSlip) },
  { value: 'slip_only', label: 'No tank reading', count: (m) => whole(m.slipOnly) },
  { value: 'unassessed', label: 'Comparison unavailable', count: (m) => whole(m.unassessed) },
  // A gauge jump is never in "All fills" or any total; it is listed only when asked for.
  { value: 'sensor_glitch', label: 'Gauge jumps', count: (m) => whole(m.sensorGlitch) },
];

/** How many fills "All fills" holds for this answer. */
export const allFillsCount = (meta) => (meta ? RESULTS[0].count(meta) : 0);

/** The "Result" filter: every result the list can be narrowed to, with its count. */
export function resultOptions(meta) {
  return RESULTS.map((result) => ({
    value: result.value,
    label: meta ? `${result.label} (${formatNum(result.count(meta))})` : result.label,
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

export function truckCell(row) {
  if (!row.vehicleNo) return missing('No truck on this fill');
  return cell(row.vehicleNo, [row.model || 'Model not on record']);
}

export function whenCell(row) {
  const when = row.at ? humanDateTime(row.at) : null;
  if (!when) return missing('No time on this fill');
  return cell(when, [
    row.slipLitres != null
      ? 'The time written on the bill'
      : 'The time the tank sensor saw the diesel go in',
  ]);
}

export function tankCell(row) {
  if (row.result === 'GAUGE_JUMP') {
    return cell(
      '0',
      [
        'Gauge jump: the level went up and came back, so no diesel went in',
        known(row.rawLitres) ? `The gauge jumped ${oneDecimal(row.rawLitres)}` : null,
      ],
      { muted: true },
    );
  }
  if (!known(row.sensorLitres)) {
    return missing(
      'No tank reading for this bill',
      'The sensor may have been offline, or the bill is for another truck',
    );
  }
  return cell(wholeLitres(row.sensorLitres), [
    known(row.rawLitres) ? `The gauge rose ${oneDecimal(row.rawLitres)}` : null,
    row.gainBills > 0
      ? `Corrected from ${counted(row.gainBills, 'bill', 'bills')} of this truck`
      : 'Corrected with the fleet average: no bills for this truck yet',
    known(row.bandL) ? `Normal error ± ${oneDecimal(row.bandL)}` : null,
  ]);
}

export function billCell(row) {
  if (!known(row.slipLitres)) return missing('No bill logged for this fill');
  return cell(wholeLitres(row.slipLitres), [
    `${oneDecimal(row.slipLitres)} written on the bill`,
    row.channel === 'WHATSAPP' ? 'Sent on WhatsApp' : null,
    row.acceptedBy === 'AUTO'
      ? 'Accepted automatically'
      : row.acceptedBy === 'PERSON'
        ? 'Accepted by a person'
        : null,
  ]);
}

const NO_GAP_REASON = {
  BILL_MISSING: 'No bill to compare the tank with',
  NO_TANK_READING: 'No tank reading to compare the bill with',
  COMPARISON_UNAVAILABLE: 'This tank reading cannot be compared with a single bill',
  GAUGE_JUMP: 'Not a refuel',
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

export function gapCell(row) {
  const difference = tankMinusBill(row);
  if (difference == null) {
    return missing(NO_GAP_REASON[row.result] || 'Tank and bill cannot be compared');
  }
  const gap = Math.round(difference);
  const text = gap > 0 ? `+${formatNum(gap)}` : gap < 0 ? `−${formatNum(-gap)}` : '0';
  return cell(
    text,
    [
      `Tank ${oneDecimal(row.sensorLitres)} − bill ${oneDecimal(row.slipLitres)}`,
      known(row.billToleranceL)
        ? `This truck’s usual gap: ± ${oneDecimal(row.billToleranceL)}`
        : null,
      row.status === 'FLAGGED' ? 'Outside the usual gap: check the bill' : null,
    ],
    { warn: row.status === 'FLAGGED' },
  );
}

/** What the result chip's tooltip says. */
export function resultDetails(row) {
  const explanation = fillExplanation(row);
  return [
    explanation ? explanation.text : 'No result for this fill',
    closedWithoutBill(row) ? CLOSED_REASON[row.raw.closedBy] || CLOSED_REASON.PERIOD : null,
  ].filter(Boolean);
}

export function pumpCell(row) {
  if (!row.location) {
    return missing('No saved pump at this spot and no station name on the bill');
  }
  return cell(row.location, [
    row.pumpNameSource === 'SAVED' ? 'A pump saved in Place Hub' : 'The station name on the bill',
    row.billLocation && row.billLocation !== row.location
      ? `On the bill: ${row.billLocation}`
      : null,
  ]);
}

export function driverCell(row) {
  const name = row.raw?.slip?.driverName || null;
  if (name) return cell(name, ['The driver on the bill']);
  return missing(
    known(row.slipLitres) ? 'No driver on the bill' : 'No bill, so no driver on record',
  );
}

export function rateCell(row) {
  if (!known(row.rate?.value)) {
    return missing(known(row.slipLitres) ? 'No rate or amount on the bill' : 'No bill logged');
  }
  return cell(rupeesPerLitre(row.rate.value), [
    row.rate.provenance === 'CALCULATED'
      ? 'Bill amount ÷ bill litres'
      : 'The rate written on the bill',
  ]);
}

export function amountCell(row) {
  if (!known(row.totalAmount)) {
    return missing(known(row.slipLitres) ? 'No amount on the bill' : 'No bill logged');
  }
  const written = row.raw?.slip?.totalAmount;
  return cell(formatINR(row.totalAmount), [
    written != null && written !== ''
      ? 'The amount written on the bill'
      : 'Bill litres × bill rate',
  ]);
}

export function odometerCell(row) {
  if (!known(row.odometer)) return missing('No odometer reading with this fill');
  const source = row.odometerSource ? ODOMETER_SOURCE[row.odometerSource] : null;
  return cell(formatNum(Math.round(row.odometer)), [
    source ? `From: ${source.toLowerCase()}` : 'Typed in with the bill',
  ]);
}

/** Rate, amount and driver come off a bill: with none on the page they are left out. */
export const pageHasBill = (rows) => rows.some((row) => known(row.slipLitres));
