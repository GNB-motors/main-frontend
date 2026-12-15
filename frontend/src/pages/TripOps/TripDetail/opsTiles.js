/**
 * The header KPI tiles from tripOpsSummary(): label, value, note and the tab
 * each opens. Pure; tested in opsTiles.test.js. A tile whose read is still
 * loading says so; an unknown figure is `—` with the reason in its note.
 */
import { formatNum } from '../../../utils/formatters';
import { inr, measured } from '../shared/opsFormat';

function partNote(sum, noun) {
  if (!sum) return '';
  if (sum.value == null) return `No ${noun} recorded yet`;
  if (sum.unknown > 0) return `Known on ${sum.known} of ${sum.known + sum.unknown} loads`;
  return '';
}

function papersNote(p) {
  if (!p || p.value == null) return 'Document pack not checked';
  const total = p.known + p.unknown;
  if (p.unknown > 0) {
    return p.value > 0
      ? `At least this many · checked on ${p.known} of ${total} loads`
      : `None missing on ${p.known} of ${total} loads; the rest not checked`;
  }
  return p.value ? 'From the document pack' : 'Pack complete';
}

export function opsTiles(summary, { loadsOn, costsOn, loadsLoading, pnlLoading, packsLoading }) {
  const tiles = [];
  if (loadsOn) {
    tiles.push({
      id: 'loads',
      label: 'Loads',
      loading: loadsLoading && summary.loadCount == null,
      value: summary.loadCount == null ? '—' : formatNum(summary.loadCount),
      unknown: summary.loadCount == null,
      note:
        summary.loadCount == null
          ? 'Loads not loaded'
          : summary.loadCount
            ? 'On this trip'
            : 'None added yet',
      tab: 'loads',
    });
    const t = summary.tonnes;
    tiles.push({
      id: 'tonnes',
      label: 'Tonnes',
      loading: loadsLoading && !t,
      value: t?.value == null ? '—' : `${formatNum(t.value, { decimals: 1 })} t`,
      unknown: t?.value == null,
      estimated: Boolean(t && t.value != null && t.unknown > 0),
      note: partNote(t, 'tonnes') || 'Delivered, else loaded',
      tab: 'loads',
    });
    const f = summary.freight;
    tiles.push({
      id: 'freight',
      label: 'Freight',
      loading: loadsLoading && !f,
      value: f?.value == null ? '—' : inr(f.value),
      unknown: f?.value == null,
      estimated: Boolean(f && f.value != null && f.unknown > 0),
      note: partNote(f, 'rate or quantity') || 'Rate × billable quantity',
      tab: 'loads',
    });
  }
  if (costsOn) {
    const c = measured(summary.costs);
    tiles.push({
      id: 'costs',
      label: 'Costs',
      loading: pnlLoading && !summary.costs,
      value: c.text,
      unknown: c.unknown,
      estimated: c.estimated,
      note: c.unknown ? c.why : c.basisText,
      tab: 'costs',
    });
    const m = measured(summary.margin);
    tiles.push({
      id: 'margin',
      label: 'Margin',
      loading: pnlLoading && !summary.costs,
      value: m.text,
      unknown: m.unknown,
      estimated: m.estimated,
      bad: !m.unknown && Number(summary.margin?.value) < 0,
      note: m.unknown ? m.why : m.basisText,
      tab: 'costs',
    });
  }
  if (loadsOn) {
    const p = summary.papers;
    const partial = Boolean(p && p.unknown > 0);
    tiles.push({
      id: 'papers',
      label: 'Papers missing',
      // A disabled pack read has no work to finish when the trip has no loads.
      loading: Boolean(
        (loadsLoading && summary.loadCount == null) ||
        (packsLoading && summary.loadCount > 0 && !p?.known),
      ),
      // None missing on the loads checked is not "complete" while others are unknown.
      value: p?.value == null || (partial && p.value === 0) ? '—' : formatNum(p.value),
      unknown: p?.value == null || (partial && p.value === 0),
      estimated: partial && p.value > 0,
      bad: p?.value > 0,
      note: papersNote(p),
      tab: 'papers',
    });
  }
  return tiles;
}
