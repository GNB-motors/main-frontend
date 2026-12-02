export const measured = (n) => typeof n === 'number' && Number.isFinite(n);
export const numberText = (n) =>
  measured(n) ? n.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '—';
export function metricValues(metric) {
  if (measured(metric.observedPer100Km))
    return {
      observed: metric.observedPer100Km,
      expected: metric.expectedPer100Km,
      unit: metric.unit,
    };
  if (!(metric.exposure > 0)) return { observed: null, expected: null, unit: metric.unit };
  const factor = metric.kind === 'SHARE' ? 100 : 1;
  return {
    observed: measured(metric.observed) ? (metric.observed / metric.exposure) * factor : null,
    expected: measured(metric.expected) ? (metric.expected / metric.exposure) * factor : null,
    unit: metric.kind === 'SHARE' ? '%' : metric.unit,
  };
}
export function comparisonLabel(metric) {
  if (metric.grade === 'BETTER') return { label: 'Better than expected', tone: 'ok' };
  if (metric.grade === 'WORSE') return { label: 'Worse than expected', tone: 'warn' };
  return {
    label: measured(metric.ratio) ? 'No clear difference' : 'Not compared',
    tone: 'neutral',
  };
}
export function intervalText(metric) {
  if (!Array.isArray(metric.interval) || !metric.interval.every(measured)) return 'Not available';
  return `${numberText(metric.interval[0])}× – ${numberText(metric.interval[1])}×`;
}

/** A measure the truck feed cannot answer at all (clutch, lugging, …), as opposed to "not enough driving yet". */
export const isUnavailable = (metric) => metric?.availability === 'NOT_AVAILABLE';

export const sentence = (text) => {
  const t = String(text || '')
    .trim()
    .replace(/\.$/, '');
  return t ? `${t.charAt(0).toUpperCase()}${t.slice(1)}.` : '';
};

/**
 * The server's notes about the data behind a report, read into owner words:
 * the read cap becomes one warning, the plates with no truck record collapse
 * into one de-duplicated list, the rest become sentences. Unknown notes are
 * kept, never dropped.
 */
export function readNotes(notes = []) {
  let capped = null;
  const unknownPlates = new Set();
  const other = [];
  for (const note of new Set(notes)) {
    const plate = /^no vehicle record for (.+)$/.exec(note);
    if (plate) {
      unknownPlates.add(plate[1].trim());
      continue;
    }
    const cap = /^the trace read stopped at its cap of (\d+) rows/.exec(note);
    if (cap) {
      capped = Number(cap[1]);
      continue;
    }
    const unassigned = /^([\d.]+) km of the fleet's driving had no driver/.exec(note);
    if (unassigned) {
      other.push(
        `${numberText(Number(unassigned[1]))} km of the fleet's driving had no driver on record, so it counts in nobody's expectation.`,
      );
      continue;
    }
    if (/^the peers are the whole organisation/.test(note)) {
      other.push('Peers come from the whole organisation, not only the active location.');
      continue;
    }
    other.push(sentence(note));
  }
  return { capped, unknownPlates: [...unknownPlates], other };
}

export const displayedNumber = (n) =>
  measured(n)
    ? Number(n.toLocaleString('en-IN', { useGrouping: false, maximumFractionDigits: 2 }))
    : null;
