/**
 * The trip P&L card's lines from GET /trips/:tripKey/pnl. Pure; tested in
 * pnlModel.test.js. Every line keeps its basis (Actual / Estimated / At least /
 * Unknown); margin is Unknown when revenue is, never a negative number made from
 * costs, and says what is missing.
 */
import { measured, tagText, inr } from '../shared/opsFormat';

function perKmText(value) {
  return `${inr(value)}/km`;
}

export function pnlLines(pnl) {
  if (!pnl) return null;
  const revenue = measured(pnl.revenue);
  const costs = (pnl.costs || []).map((line, index) => ({
    key: line.tag?.path || `line-${index}`,
    label: tagText(line.tag) || 'Other costs',
    count: line.count ?? null,
    ...measured(line.amount),
  }));
  const total = measured(pnl.totalCost);
  const backendMargin = measured(pnl.margin);
  const marginMissing = Array.isArray(pnl.margin?.missing)
    ? pnl.margin.missing.filter(Boolean)
    : [];
  // An unknown margin says what the backend says is missing; with no reason from
  // the backend, an unknown revenue is the reason.
  const margin = backendMargin.unknown
    ? {
        ...backendMargin,
        why: marginMissing.length
          ? `Missing: ${marginMissing.join(', ')}`
          : revenue.unknown
            ? 'Missing: revenue'
            : backendMargin.why,
      }
    : revenue.unknown
      ? { ...measured(null), why: 'Missing: revenue' }
      : backendMargin;
  const perKm = measured(pnl.perKm, perKmText);
  return {
    revenue,
    costs,
    total,
    margin: { ...margin, negative: !margin.unknown && Number(pnl.margin?.value) < 0 },
    perKm,
    km: pnl.km ?? null,
    asOf: pnl.asOf || null,
    degraded: (pnl.degraded || []).filter((d) => d && d.part),
    notes: (pnl.notes || []).filter(Boolean),
  };
}
