/**
 * SAP-wise performance — the presentation logic, pure (C5, plan items 13-15).
 *
 * Two jobs, both of which are easy to get wrong in the component:
 *
 *  1. **Never present an estimate as a fact.** The API refuses to guess: a
 *     rupee figure arrives either with a `kmPerLSource` / `inrPerLSource` or as
 *     null with a `noMoneyReason`. Everything that prints money here prints the
 *     source with it, and a row without a source prints the reason instead of a
 *     number. `0` is never substituted for a missing figure — "₹0" and "we
 *     cannot price this" are different sentences.
 *
 *  2. **Never merge two SAP km values.** The row reports `sapKmPaid` — the one
 *     value the resolver applied to the route, verbatim. There is nothing to
 *     average here: a trip carries one route and one applied value.
 *
 *  3. **Never price a group on one truck's figures.** Each trip arrives priced on
 *     ITS OWN truck (`kmPerLSource`, `inrPerLSource`); a group over several trucks
 *     is the sum of those trips and says `PER_TRIP_SUM`. An unpriceable trip is
 *     counted in `unpricedTrips` / `unpricedKm` and never folded in silently.
 *
 * No threshold is invented here: the tolerance this page shows is the org's
 * own `tolerancePct`, which the resolver stamps on each trip.
 */

const IN = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const KM = (n) => `${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 1 })} km`;
const L = (n) => `${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 1 })} L`;

export { IN, KM, L };

/** The groupings the API serves. `customer` is deliberately not here. */
export const GROUPINGS = [
  { id: 'lane', label: 'Lane' },
  { id: 'vehicle', label: 'Truck' },
  { id: 'driver', label: 'Driver' },
  { id: 'month', label: 'Month' },
];

export const TABS = [
  { id: 'performance', label: 'Performance' },
  { id: 'loss', label: 'Loss lanes' },
  { id: 'review', label: 'Link places' },
  { id: 'master', label: 'Customer master' },
  { id: 'settings', label: 'Settings & upload' },
];

/**
 * Words for where a figure came from. Never shown without the figure.
 *
 * Every code the API can send is worded here, so none can reach the screen raw:
 * a per-trip sum, the truck's own km/L or its own fill rate, the shared
 * configured diesel price, or — for a group spanning several trucks — the sum of
 * the trips' own figures. There is no ‘org median’ entry on purpose: nothing here
 * is priced on a median any more.
 */
const SOURCE_WORDS = {
  THIS_TRUCK: 'this truck',
  THIS_TRUCK_RATE: 'this truck’s fill rate',
  CONFIG_PRICE: 'the shared configured diesel price',
  PER_TRIP_SUM: 'the sum over these trips’ own trucks',
  NONE: 'not known',
};

export const sourceWords = (code) => SOURCE_WORDS[code] || null;

/**
 * What a row's extra km costs, ready to print.
 * @returns {{text: string, tone: 'money'|'unknown', note: string|null}}
 */
export function costView(row) {
  if (!row) return { text: '—', tone: 'unknown', note: null };
  if (row.extraInr == null) {
    return {
      text: '—',
      tone: 'unknown',
      note: row.extraKm > 0 ? row.noMoneyReason || 'cannot be priced yet' : null,
    };
  }
  const litres = row.extraLitres == null ? null : ` · ${L(row.extraLitres)}`;
  const kpl = sourceWords(row.kmPerLSource);
  const rate = sourceWords(row.inrPerLSource);
  const note = [kpl && `${kpl} km/L`, rate && `${rate} ${IN(row.inrPerL)}/L`]
    .filter(Boolean)
    .join(' · ');
  return { text: `${IN(row.extraInr)}${litres || ''}`, tone: 'money', note: note || null };
}

/** One row's headline numbers, for the table cell and for tests. */
export function rowView(row) {
  const cost = costView(row);
  return {
    label: row.label || row.group,
    trips: row.trips || 0,
    verdicts: { within: row.within || 0, over: row.over || 0, under: row.under || 0 },
    extraKmText: row.extraKm > 0 ? KM(row.extraKm) : '—',
    savedKmText: row.savedKm > 0 ? KM(row.savedKm) : '—',
    cost,
    // Trips this group could not price on their own truck's figures. Counted,
    // never filled in from anybody else's km/L.
    unpricedTrips: row.unpricedTrips || 0,
    unpricedKm: row.unpricedKm || 0,
    worstDeltaPct: row.worstDeltaPct,
  };
}

/** Totals line for the page footer, or null when nothing is priced. */
export function totalsOf(rows = []) {
  let extraKm = 0;
  let savedKm = 0;
  let priced = 0;
  let unpriced = 0;
  let extraInr = 0;
  for (const r of rows) {
    extraKm += r.extraKm || 0;
    savedKm += r.savedKm || 0;
    if (r.extraInr == null) unpriced += 1;
    else {
      priced += 1;
      extraInr += r.extraInr;
    }
  }
  return {
    rows: rows.length,
    extraKm,
    savedKm,
    extraInr: priced ? extraInr : null,
    priced,
    unpriced,
    text: priced
      ? `${KM(extraKm)} over SAP across ${rows.length} row${rows.length === 1 ? '' : 's'} · ${IN(extraInr)}${unpriced ? ` · ${unpriced} row${unpriced === 1 ? '' : 's'} not priced` : ''}`
      : rows.length
        ? `${KM(extraKm)} over SAP · no row can be priced yet`
        : 'No matched trips in this window',
  };
}

/**
 * A loss-lane row. Same rule as everywhere else: km always, rupees only with a
 * source and never a made-up rate.
 *
 * A route has no truck of its own, but every trip that ran it does, so the
 * rupees are priced per trip and added up over the window — `shortfallInrTotal`,
 * not a per-lane median.
 */
export function lossLaneView(row) {
  const total = row.shortfallInrTotal;
  const unpriced = row.unpricedTrips || 0;
  return {
    lane: row.lane,
    trips: row.trips,
    kmPerTripText: KM(row.shortfallKmPerTrip),
    kmTotalText: KM(row.shortfallKmTotal),
    litresText: row.litresTotal == null ? '—' : L(row.litresTotal),
    totalText: total == null ? '—' : IN(total),
    priced: total != null,
    unpricedTrips: unpriced,
    unpricedKm: row.unpricedKm || 0,
    note:
      total == null
        ? row.noMoneyReason || 'cannot be priced yet'
        : unpriced
          ? `each trip priced on its own truck; ${unpriced} of ${row.trips} could not be priced and are not in this total`
          : `each trip priced on its own truck (${sourceWords(row.kmPerLSource)} km/L, ${sourceWords(row.inrPerLSource)})`,
  };
}

/** Sort key: money first, then km, so the worst rows are never buried. */
export function byLoss(row) {
  const money = row.shortfallInrTotal ?? row.shortfallKmTotal ?? 0;
  return -money;
}

/**
 * The customer-master seam's one-line status.
 * @param {object|null} data GET /api/sap/customer-master
 */
export function masterStatus(data) {
  const c = data?.counts || { MATCHED: 0, PARTIAL: 0, UNMAPPED: 0, REJECTED: 0 };
  const total = c.MATCHED + c.PARTIAL + c.UNMAPPED + c.REJECTED;
  if (!total) {
    return {
      imported: false,
      tone: 'waiting',
      title: 'The SAP customer master has not been imported',
      text:
        'Ranking lanes by customer needs BD’s customer / plant / delivery-point file. ' +
        'The owner has it and has not sent it, so this tab stays empty rather than ' +
        'guessing which customer a lane belongs to. The importer below is ready for it.',
    };
  }
  return {
    imported: true,
    tone: c.UNMAPPED || c.REJECTED ? 'partial' : 'ok',
    title: `${total} master row${total === 1 ? '' : 's'} · ${c.MATCHED} linked`,
    text:
      `${c.PARTIAL} partially linked, ${c.UNMAPPED} with no place, ${c.REJECTED} rejected. ` +
      `Rows are never deleted: a re-import supersedes the last one. ` +
      `${data.placesLinked || 0} place${data.placesLinked === 1 ? '' : 's'} now carry the customer link.`,
  };
}