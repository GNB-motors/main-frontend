/**
 * The GST position, in words. Pure; tested in gstPositionModel.test.js.
 *
 * The rules of this file:
 *  - every number carries the sentence that explains it;
 *  - a number that has bills behind it says how many, so it can be opened;
 *  - the estimate is always labelled as an estimate.
 */

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** The one sentence that must stand under every number on this page. */
export const GST_ESTIMATE_LABEL = 'Estimate from bills in GNB — confirm with your CA before filing.';

/** The month a page opens on — the running month. */
export function defaultMonth(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/** "2026-12" -> "December 2026". A broken month says so instead of lying. */
export function monthLabel(month) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(month || ''));
  if (!match) return '';
  const index = Number(match[2]) - 1;
  if (index < 0 || index > 11) return '';
  return `${MONTH_NAMES[index]} ${match[1]}`;
}

/** The financial year a month belongs to — April to March, "2026-27". */
export function fyFromMonth(month) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(month || ''));
  if (!match) return '';
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  const startYear = monthNumber >= 4 ? year : year - 1;
  return `${startYear}-${String(startYear + 1).slice(2)}`;
}

/** The months an owner can look at: this month and the ones before it. */
export function monthOptions(count = 12, now = new Date()) {
  const options = [];
  for (let back = 0; back < count; back += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    options.push({ value, label: monthLabel(value) });
  }
  return options;
}

/** "Of every ₹100 you charge, you keep ₹72 back as credit." */
export function keepPer100Text(keepPer100, formatMoney = (n) => String(n)) {
  const value = Number(keepPer100 || 0);
  if (value <= 0) return 'Nothing comes back as credit this month.';
  return `Of every ${formatMoney(100)} GST you charge, you keep ${formatMoney(
    Math.round(value),
  )} back as credit.`;
}

/** What the cash number means in a sentence. */
export function cashToPayWords(cashToPay) {
  const value = Number(cashToPay || 0);
  if (value <= 0) return 'Nothing to pay this month — the credit you have covers the GST you collected.';
  return 'GST you collected, minus the credit you can claim, minus the credit carried in.';
}

/** The bills that were never taxed — the ones that still need a decision. */
export function untaxedText(untaxed) {
  const count = Number(untaxed?.count || 0);
  if (!count) return 'Every bill in this month is taxed.';
  const before = untaxed?.before ? ` before ${untaxed.before}` : '';
  return `${count} bill${count === 1 ? '' : 's'} never got a GST number${before}.`;
}

/** The due date, in words. */
export function dueDateText(dueDate) {
  if (!dueDate) return '';
  const date = new Date(dueDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
}

/** Which side of the ledger a set of rows belongs to. */
export function sideLabel(side) {
  return side === 'credit' ? 'purchase bills' : 'sales bills';
}

/** The headline of a set of rows: how many bills and how much money. */
export function rowsSummary(side, rows) {
  const list = rows || [];
  const total = list.reduce((sum, row) => sum + Number(row.gst || 0), 0);
  const bills = list.length;
  if (!bills) return `No ${sideLabel(side)} behind this number this month.`;
  return `${bills} ${sideLabel(side)} · ${total} GST`;
}

/** The GTA option an owner picks for a financial year, in words. */
export const GTA_OPTIONS = Object.freeze([
  { value: 'FCM_18', label: '18 % with input tax credit' },
  { value: 'FCM_5', label: '5 % without input tax credit' },
  { value: 'NOT_OPTED', label: '5 % under reverse charge — the customer pays' },
]);
