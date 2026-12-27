/**
 * The words and links of the Fuel checks page — pure.
 *
 * The server gives every drop one result; this file says it to the owner. A
 * number nobody could measure is "Cannot be checked", never 0.
 */
import { DASH, formatInr, formatIst, formatIstDate, formatL } from '@/utils/redesign/format';
import { toISTDateString } from '@/utils/dateUtils';

/** What each result means and what to do about it. */
export const RESULTS = Object.freeze({
  LOSS: {
    label: 'Likely loss',
    tone: 'bad',
    text: 'Diesel left the tank while the truck was parked, and the level stayed down.',
    todo: 'Ask the driver what happened at this time.',
  },
  DAY_SHORT: {
    label: 'Day does not add up',
    tone: 'warn',
    text: 'More diesel left the tank on this day than the engine burned. This is not proof of theft.',
    todo: 'Compare the bills and the trips of this day with the numbers below.',
  },
  SMALL: {
    label: 'Small drop',
    tone: 'neutral',
    text: 'A small drop while the truck was parked. The gauge alone can cause this much.',
    todo: 'Nothing to do, unless it keeps happening on this truck.',
  },
  MOVING: {
    label: 'Fell while driving',
    tone: 'neutral',
    text: 'The level fell more than the engine burned while the truck was driving.',
    todo: 'If it happens again, have the gauge and the fuel line checked.',
  },
  GAUGE: {
    label: 'Gauge fault',
    tone: 'info',
    text: 'The fuel gauge jumped. This is not counted as diesel lost.',
    todo: 'Get the fuel gauge of this truck checked.',
  },
  CHECKING: {
    label: 'Being checked',
    tone: 'neutral',
    text: 'The level fell. We wait for more readings before we call it a loss.',
    todo: 'Nothing to do yet. The result comes within some hours.',
  },
  REPORTED: {
    label: 'Reported, not checked',
    tone: 'neutral',
    text: 'An older check reported this drop. It was never checked against later readings.',
    todo: 'Open the replay to see where the truck stood.',
  },
  NOT_THEFT: {
    label: 'Not theft',
    tone: 'ok',
    text: 'This drop was answered as not theft.',
    todo: null,
  },
  CAME_BACK: {
    label: 'Level came back',
    tone: 'ok',
    text: 'The level came back by itself. It was the gauge, no diesel is missing.',
    todo: null,
  },
  NOTHING: {
    label: 'Nothing missing',
    tone: 'ok',
    text: 'Checked: no diesel is missing.',
    todo: null,
  },
});
/** A result this version of the page does not know yet. */
const OTHER_RESULT = { label: 'Other', tone: 'neutral', text: '', todo: null };

export const ANSWERS = Object.freeze([
  { value: 'THEFT', label: 'Theft' },
  { value: 'NOT_THEFT', label: 'Not theft' },
  { value: 'MECHANIC', label: 'Sent to mechanic' },
]);
const ANSWERED_LABEL = { THEFT: 'Theft, as answered', MECHANIC: 'Sent to mechanic' };

/** Results without lost diesel: their litres are a gauge moving, so they have no price. */
const NO_LOSS = new Set(['GAUGE', 'CAME_BACK', 'NOTHING', 'NOT_THEFT']);
/** Left out of the list until they are picked. */
const ONLY_WHEN_PICKED = new Set(['CAME_BACK', 'NOTHING']);

/** Everything the list and the detail say about one row. */
export function checkView(row) {
  const result = RESULTS[row.result] || OTHER_RESULT;
  const wholeDay = row.source === 'DAY';
  return {
    ...result,
    label: ANSWERED_LABEL[row.answer?.value] || result.label,
    when: wholeDay ? formatIstDate(row.at) : formatIst(row.at, { withDate: true }),
    where: wholeDay ? 'Whole day' : row.place || 'Place not known',
    levels:
      row.beforeL == null || row.afterL == null
        ? DASH
        : `${formatL(row.beforeL)} → ${formatL(row.afterL)}`,
    litres: formatL(row.litres),
    inr: NO_LOSS.has(row.result) ? DASH : formatInr(row.inr),
  };
}

/** The doubts a row carries, in the owner's words. */
export function doubtsOf(row) {
  return [
    row.gaugeDoubt
      ? 'The gauge of this truck jumps at other times too. Check the tank before you decide.'
      : null,
    row.day?.zeroReading
      ? 'The gauge read 0 L at one end of the day. It probably lost its signal, so check the gauge first.'
      : null,
  ].filter(Boolean);
}

/** The filter chips: the results that occurred, and the picked one. */
export function resultChips(counts, picked) {
  const known = counts || {};
  const all = Object.keys(RESULTS)
    .filter((key) => !ONLY_WHEN_PICKED.has(key))
    .reduce((sum, key) => sum + (known[key] || 0), 0);
  return [
    { key: '', label: 'All', count: all },
    ...Object.keys(RESULTS)
      .filter((key) => known[key] > 0 || key === picked)
      .map((key) => ({ key, label: RESULTS[key].label, count: known[key] || 0 })),
  ];
}

const REASON_TEXT = {
  NEVER_SENT: (n) => `${n} ${n === 1 ? 'sends' : 'send'} no fuel level`,
  LATE: (n) => `${n} stopped sending the fuel level`,
  NOT_WORKING: (n) => `${n} ${n === 1 ? 'has' : 'have'} a gauge that does not work`,
  TOO_FEW: (n) => `${n} ${n === 1 ? 'has' : 'have'} too few readings`,
};

/** "Checked: 1 of 14 trucks. 12 send no fuel level, 1 has too few readings." */
export function coverageText(coverage) {
  if (!coverage || coverage.trucks == null) return null;
  const { trucks, checked } = coverage;
  if (!trucks) return 'No truck in this selection.';
  const why = (coverage.unchecked || [])
    .map((g) => (REASON_TEXT[g.reason] ? REASON_TEXT[g.reason](g.count) : null))
    .filter(Boolean)
    .join(', ');
  const lead = checked
    ? `Checked: ${checked} of ${trucks} ${trucks === 1 ? 'truck' : 'trucks'}.`
    : trucks === 1
      ? 'This truck cannot be checked.'
      : `None of the ${trucks} trucks can be checked.`;
  return why ? `${lead} ${why.charAt(0).toUpperCase()}${why.slice(1)}.` : lead;
}

const REASON_TITLE = {
  NEVER_SENT: 'Send no fuel level',
  LATE: 'Stopped sending the fuel level',
  NOT_WORKING: 'Gauge does not work',
  TOO_FEW: 'Too few readings in this period',
};

/** The trucks behind the coverage line, grouped by what is missing. */
export function uncheckedGroups(coverage) {
  return (coverage?.unchecked || []).map((g) => ({
    key: g.reason,
    title: REASON_TITLE[g.reason] || 'Not checked',
    trucks: (g.trucks || []).map((t) => ({
      registrationNumber: t.registrationNumber,
      // Since when it is silent; a truck that never sent a level has no such time.
      last:
        g.reason === 'LATE' && t.lastAt
          ? `last on ${formatIst(t.lastAt, { withDate: true })}`
          : null,
    })),
  }));
}

const NOT_CHECKED = 'Cannot be checked';

/** The four figures above the list. */
export function kpiValues(totals) {
  const known = totals && totals.likelyLoss != null;
  if (!known) return { loss: NOT_CHECKED, diesel: DASH, gauge: DASH, answer: DASH };
  return {
    loss: String(totals.likelyLoss),
    diesel:
      totals.inr == null
        ? formatL(totals.litres)
        : `${formatL(totals.litres)}, ${formatInr(totals.inr)}`,
    gauge: String(totals.gaugeTrucks ?? DASH),
    answer: String(totals.toAnswer ?? DASH),
  };
}

/** Old links said which layer and which log; both now mean one of two tabs. */
export function tabOf(params) {
  const tab = params.get('fuelTab');
  if (tab === 'cases' || tab === 'places') return tab;
  return params.get('fuelView') === 'hotspots' ? 'places' : 'cases';
}

/** `/fuel-checks?…` for one truck, some days, one result or one case. */
export function fuelChecksLink({ vehicle, from, to, result, caseId } = {}) {
  const params = new URLSearchParams();
  if (vehicle) params.set('vehicle', vehicle);
  const first = from ? toISTDateString(from) : null;
  const last = to ? toISTDateString(to) : first;
  if (first) {
    params.set('from', first);
    params.set('to', last);
  }
  if (result) params.set('result', result);
  if (caseId) params.set('case', caseId);
  const query = params.toString();
  return query ? `/fuel-checks?${query}` : '/fuel-checks';
}
