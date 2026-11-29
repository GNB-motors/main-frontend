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
 * @param {{ loads?: Object[] }|null} loadsData  GET /trips/:tripKey/loads
 * @param {Object|null} pnl                       GET /trips/:tripKey/pnl
 * @param {Object} packs                          loadId -> pack-status or { error }
 */
export function tripOpsSummary(loadsData, pnl, packs = {}) {
  const loads = Array.isArray(loadsData?.loads) ? loadsData.loads : null;
  const tonnes = loads ? sumKnown(loads.map((l) => l.tonnes)) : null;
  const freight = loads ? sumKnown(loads.map((l) => l.freight?.value)) : null;
  const packList = loads ? loads.map((l) => packs[l._id]).filter((p) => p && !p.error) : [];
  const missing = packList.length
    ? packList.reduce((n, p) => n + (isKnown(p.missingCount) ? Number(p.missingCount) : 0), 0)
    : null;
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
    papersMissing: missing,
    packsChecked: packList.length,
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
  if (isKnown(summary?.papersMissing) && summary.papersMissing > 0) {
    out.push(
      `${summary.papersMissing} paper${summary.papersMissing === 1 ? '' : 's'} missing from the document pack.`,
    );
  }
  if (summary?.freight?.unknown > 0) {
    out.push(
      `Freight unknown on ${summary.freight.unknown} load${summary.freight.unknown === 1 ? '' : 's'}: no rate or quantity yet.`,
    );
  }
  return out;
}
