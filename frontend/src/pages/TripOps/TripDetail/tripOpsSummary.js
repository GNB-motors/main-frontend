/**
 * The trip's operations figures for the header KPI strip and notice strip:
 * loads, tonnes, freight, costs, margin and papers missing. Pure; tested in
 * tripOpsSummary.test.js.
 *
 * A sum over loads is only "known" when every load's part is known; otherwise
 * the known part is shown as partial with the count that is missing. Nothing
 * unknown is ever counted as 0.
 */
import { isKnown } from '../shared/opsFormat';
import { ewbState } from './paperModel';

function sumKnown(values) {
  const known = values.filter(isKnown).map(Number);
  return {
    value: known.length ? known.reduce((a, b) => a + b, 0) : null,
    known: known.length,
    unknown: values.length - known.length,
  };
}

/**
 * Papers missing over every load's pack. A pack that is still loading, failed,
 * was past the read cap (`skipped`) or has no count is unknown, never 0: the
 * total is then partial (`unknown` > 0), and `notChecked` counts the loads
 * that will not be checked on this view (failed, skipped, no count).
 */
function papersOver(loads, packs) {
  let value = null;
  let known = 0;
  let notChecked = 0;
  for (const load of loads) {
    const pack = packs[load._id];
    if (pack && !pack.error && !pack.skipped && isKnown(pack.missingCount)) {
      value = (value ?? 0) + Number(pack.missingCount);
      known += 1;
    } else if (pack) {
      notChecked += 1;
    }
  }
  return { value, known, unknown: loads.length - known, notChecked };
}

/**
 * @param {{ loads?: Object[] }|null} loadsData  GET /trips/:tripKey/loads
 * @param {Object|null} pnl                       GET /trips/:tripKey/pnl
 * @param {Object} packs                          loadId -> pack-status or { error }
 */
export function tripOpsSummary(loadsData, pnl, packs = {}) {
  const loads = Array.isArray(loadsData?.loads) ? loadsData.loads : null;
  const tonnes = loads ? sumKnown(loads.map((l) => l.tonnes)) : null;
  const freight = loads ? sumKnown(loads.map((l) => l.freight?.value)) : null;
  const papers = loads ? papersOver(loads, packs) : null;
  const revenueKnown = isKnown(pnl?.revenue?.value) && pnl?.revenue?.basis !== 'UNKNOWN';
  return {
    loadCount: loads ? loads.length : null,
    tonnes,
    freight,
    costs: pnl?.totalCost || null,
    // Margin with no revenue is unknown, not a negative number (plan P4).
    margin: revenueKnown
      ? pnl?.margin || null
      : { value: null, basis: 'UNKNOWN', missing: ['revenue'] },
    papers,
  };
}

/**
 * One-line notices for the header's notice strip, most urgent first.
 * @param {Object[]} loads
 * @param {Object} summary  tripOpsSummary()
 * @param {{ tripReg?: string, now?: number }} options
 */
export function tripOpsNotices(loads, summary, { tripReg, now = Date.now() } = {}) {
  const out = [];
  for (const load of loads || []) {
    for (const ewb of load.ewbs || []) {
      const state = ewbState(ewb, { tripReg, delivered: load.status !== 'OPEN', now });
      if (state.expired)
        out.push(`E-way bill ${ewb.number} has expired and the load is not delivered.`);
      if (state.vehicleMismatch)
        out.push(
          `E-way bill ${ewb.number} names ${ewb.vehicleOnEwb}, not this truck: Part-B needs updating.`,
        );
    }
  }
  const papers = summary?.papers;
  if (papers?.value > 0) {
    const n = papers.value;
    out.push(
      `${papers.unknown > 0 ? 'At least ' : ''}${n} paper${n === 1 ? '' : 's'} missing from the document pack.`,
    );
  }
  if (papers?.notChecked > 0) {
    out.push(
      `Document pack not checked on ${papers.notChecked} load${papers.notChecked === 1 ? '' : 's'}.`,
    );
  }
  if (summary?.freight?.unknown > 0) {
    out.push(
      `Freight unknown on ${summary.freight.unknown} load${summary.freight.unknown === 1 ? '' : 's'}: no rate or quantity yet.`,
    );
  }
  return out;
}
