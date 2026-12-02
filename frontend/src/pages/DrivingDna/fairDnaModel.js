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

export const displayedNumber = (n) =>
  measured(n)
    ? Number(n.toLocaleString('en-IN', { useGrouping: false, maximumFractionDigits: 2 }))
    : null;
