/**
 * The Costs page as pure functions (handoff doc §3.5, decision A7/D5): the
 * date range, the stat cards, the summary rows and the list rows. Reads the
 * shapes in ../CONTRACT_ASSUMPTIONS.md (rows 35, 36). Unknown is never 0.
 */
import { formatNum } from '../../../utils/formatters';
import { dateInput, day, inr, isKnown, measured, tagText, words } from '../shared/opsFormat';

export const GROUP_BY = Object.freeze([
  { id: 'vehicle', label: 'Truck' },
  { id: 'month', label: 'Month' },
  { id: 'tag', label: 'Cost head' },
]);

export const PAYMENT_MODE_LABELS = Object.freeze({
  CASH: 'Cash',
  UPI: 'UPI',
  FASTAG: 'FASTag',
  FUEL_CARD: 'Fuel card',
  DRIVER_ADVANCE: 'Driver advance',
  CREDIT: 'Credit',
});

/** This month so far, as date-input values in IST. */
export function monthRange(now = new Date()) {
  const today = dateInput(now);
  return { from: `${today.slice(0, 8)}01`, to: today };
}

/** Date inputs (IST days) → the API's from/to instants, whole days inclusive. */
export function rangeParams({ from, to }) {
  const out = {};
  if (from) out.from = new Date(`${from}T00:00:00+05:30`).toISOString();
  if (to) out.to = new Date(`${to}T23:59:59.999+05:30`).toISOString();
  return out;
}

/** The filters as query params, empty ones left out. */
export function filterParams(filters) {
  const out = rangeParams(filters);
  if (filters.vehicleId) out.vehicleId = filters.vehicleId;
  if (filters.tag) out.tag = filters.tag;
  return out;
}

const asMeasured = (value) =>
  value != null && typeof value === 'object'
    ? value
    : { value: isKnown(value) ? Number(value) : null };

/** "2026-11" → "Nov 2026"; anything else is returned as it is. */
export function monthLabel(key) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(key || ''));
  if (!m) return key || '—';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

const perKmText = (value) => `${inr(value)}/km`;

/** One summary row for display. */
export function summaryRow(row, groupBy) {
  const label =
    groupBy === 'month'
      ? monthLabel(row.label || row.key)
      : groupBy === 'tag'
        ? row.label || tagText({ path: row.key }) || 'No cost head'
        : row.label || row.key || 'No truck';
  return {
    key: String(row.key ?? label),
    label,
    total: measured(asMeasured(row.total)),
    count: isKnown(row.count) ? formatNum(Number(row.count)) : '—',
    perKm: row.perKm ? measured(asMeasured(row.perKm), perKmText) : null,
    revenue: row.revenue ? measured(asMeasured(row.revenue)) : null,
  };
}

/** Whether any row carries ₹/km or revenue, so the table shows those columns. */
export function summaryColumns(rows = []) {
  return {
    perKm: rows.some((r) => r.perKm != null),
    revenue: rows.some((r) => r.revenue != null),
  };
}

const NOT_REPORTED = 'The cost summary does not report this yet';

/**
 * The four stat cards from the summary answer. Refunds and costs with no trip
 * come from optional summary fields; when absent they read `—` with the reason.
 */
export function statsView(summary) {
  const rows = Array.isArray(summary?.rows) ? summary.rows : [];
  const total = measured(asMeasured(summary?.total));
  // Costs with no amount are not in the total: the card says so instead of
  // reading "Actual" for a figure that leaves them out.
  const unpriced = isKnown(summary?.unpriced?.count) ? Number(summary.unpriced.count) : 0;
  const unpricedNote =
    unpriced > 0 ? `${formatNum(unpriced)} costs have no amount, not in this total` : null;
  const counts = rows.map((r) => r.count).filter(isKnown);
  const lines = counts.length ? counts.reduce((a, b) => a + Number(b), 0) : null;
  // A group whose count is unknown makes the line total partial, never complete.
  const uncounted = rows.length - counts.length;
  const refunds = summary?.refunds;
  const noTrip = summary?.withoutTrip;
  return {
    total: {
      ...total,
      partial: total.partial || unpriced > 0,
      note: unpricedNote || (total.unknown ? total.why : total.basisText),
    },
    lines:
      lines == null
        ? {
            text: '—',
            partial: false,
            why: rows.length ? 'Line counts not reported' : 'No cost lines in this period',
          }
        : {
            text: formatNum(lines),
            partial: uncounted > 0,
            why:
              uncounted > 0
                ? `Partial: counted in ${counts.length} of ${rows.length} groups`
                : null,
          },
    refunds: refunds
      ? {
          text: measured(asMeasured(refunds.total ?? refunds)).text,
          why: isKnown(refunds.count) ? `${formatNum(refunds.count)} refunds` : null,
        }
      : { text: '—', why: NOT_REPORTED },
    withoutTrip: noTrip
      ? {
          text: isKnown(noTrip.count) ? formatNum(noTrip.count) : '—',
          why:
            noTrip.total != null
              ? `${measured(asMeasured(noTrip.total)).text} not tied to a trip`
              : null,
        }
      : { text: '—', why: NOT_REPORTED },
  };
}

/** "Driver · Raju" / "Office" / "—". */
export function paidByText(paidBy) {
  if (!paidBy) return '—';
  const parts = [words(paidBy.kind), paidBy.name].filter(Boolean);
  return parts.length ? parts.join(' · ') : '—';
}

/** The trip a cost belongs to, as a link target, or null for a truck-level cost. */
export function tripHref(cost) {
  if (cost.autoTripId) return `/auto-trips/${encodeURIComponent(cost.autoTripId)}`;
  if (cost.autoTripKey) return `/auto-trips?search=${encodeURIComponent(cost.autoTripKey)}`;
  return null;
}

/** One list row for display. A refund reads as a negative amount. */
export function costRow(cost) {
  const amount = isKnown(cost.amount) ? Number(cost.amount) : null;
  const signed = amount != null && cost.isRefund && amount > 0 ? -amount : amount;
  const head = (cost.tags || [])[0];
  return {
    id: cost._id,
    date: day(cost.expenseDate),
    title: cost.title || '—',
    head: head ? tagText(head) : words(cost.category) || '—',
    truck: cost.vehicle?.registrationNumber || '—',
    tripHref: tripHref(cost),
    tripText: cost.autoTripKey ? 'Open trip' : 'No trip',
    payment: PAYMENT_MODE_LABELS[cost.paymentMode] || words(cost.paymentMode) || '—',
    paidBy: paidByText(cost.paidBy),
    amount: signed == null ? '—' : inr(signed),
    refund: Boolean(cost.isRefund),
  };
}
