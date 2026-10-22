/**
 * vehicleUsageLogic — pure display logic for the vehicle page's usage ledger.
 *
 * Rule for everything in this file: a tile states its source and its window.
 * Where two sources disagree, both numbers are returned and neither is chosen
 * for the user. Where a source is empty, the tile says what it will show and
 * why it is empty — never a bare "No data", never a zero standing in for
 * "we don't know".
 *
 * No thresholds live here and none may be added: a tile that hides itself
 * because a number crossed a hard-coded line is a bug that reads as a feature.
 * Where a judgement is genuinely needed (does this discrepancy matter?), the
 * answer belongs to the benchmark ledger's per-org learned band, so this module
 * reports the numbers and the band is simply absent.
 */

const fmt = (n, decimals = 2) =>
  n == null || Number.isNaN(Number(n))
    ? '—'
    : Number(n).toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

export const formatKm = (n) => (n == null ? '—' : `${fmt(n, 0)} km`);
export const formatL = (n) => (n == null ? '—' : `${fmt(n, 0)} L`);
export const formatKpl = (n) => (n == null ? '—' : `${fmt(n, 2)} km/L`);

/** Source labels a reader can act on, not collection names. */
const SOURCE_LABEL = {
  FLEETEDGE_INSIGHT_TILES: 'Telemetry tiles',
  ODOMETER_WINDOW: 'Odometer reconciliation',
  LANE_SAP_SHEET: 'BD contract sheet',
};

export function sourceLabel(source) {
  return SOURCE_LABEL[source] || source || 'unknown source';
}

/** One reading paired with where it came from and the span it covers. */
export function reading(value, source, window, extra = {}) {
  return {
    value: value == null ? null : Number(value),
    source,
    sourceLabel: sourceLabel(source),
    window: window || null,
    windowLabel: windowLabel(window),
    present: value != null && Number.isFinite(Number(value)),
    ...extra,
  };
}

/** "no window requested" is itself information — say what it means. */
export function windowLabel(window) {
  if (!window || (!window.from && !window.to)) return 'All data held for this truck';
  const from = window.from ? formatDay(window.from) : 'the start of our records';
  const to = window.to ? formatDay(window.to) : 'now';
  return `${from} → ${to}`;
}

function formatDay(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * iALERT reports one row a day; FleetEdge reports hourly tiles. Both are additive.
 *
 * An EMPTY provider list means FleetEdge, not "unknown": the fuel model carries
 * no default on `provider` precisely so FleetEdge documents stay byte-identical,
 * so every FleetEdge row arrives untagged and only iALERT rows carry 'IALERT'.
 */
export function granularityLabel(providers, windows) {
  const list = providers || [];
  const hasIalert = list.includes('IALERT');
  const hasFleetEdge = list.some((p) => p !== 'IALERT');
  if (hasIalert && hasFleetEdge) return 'Hourly tiles and daily reports';
  if (hasIalert) return 'One row per day (iALERT)';
  if (hasFleetEdge || (list.length === 0 && windows > 0)) return 'Hourly tiles';
  return windows ? `${windows} row${windows === 1 ? '' : 's'}` : 'no rows yet';
}

/**
 * The distance tile. Ours and truth, side by side, with the difference.
 *
 * The difference is the SERVER's number, never one recomputed here. Ours is
 * every tile the truck reported; truth is only the spans the nightly
 * reconciliation closed an odometer window for, so `ours.km - truth.odometerKm`
 * subtracts two spans that do not meet and reads as disagreement when it is
 * really missing coverage. The server already splits ours by the truth windows'
 * own spans and returns the difference over that shared span
 * (`crossCheck.differenceKm`), with the uncovered remainder named separately as
 * `crossCheck.oursOutsideTruthKm`.
 *
 * `disagrees` is a boolean fact about the two numbers — not a verdict about
 * which one is wrong and not a grade. Deciding whether the gap matters needs
 * the learned per-org band, which this surface deliberately does not carry.
 */
export function distanceTiles(usage) {
  const ours = reading(usage?.ours?.km, 'FLEETEDGE_INSIGHT_TILES', oursWindow(usage?.ours), {
    granularity: granularityLabel(usage?.ours?.providers, usage?.ours?.windows),
    windows: usage?.ours?.windows ?? 0,
  });
  const truth = reading(usage?.truth?.odometerKm, 'ODOMETER_WINDOW', truthWindow(usage?.truth), {
    // Road-matched km is a third number on the truth side and belongs with
    // it, not folded into ours.
    roadMatchedKm: usage?.truth?.groundKm ?? null,
    gapKm: usage?.truth?.gapKm ?? null,
    windows: usage?.truth?.windows ?? 0,
  });

  const both = ours.present && truth.present;
  // Null whenever the server did not hand over a comparable figure. Subtracting
  // the two headline totals here is what used to print coverage as disagreement.
  const differenceKm = both ? numOrNull(usage?.crossCheck?.differenceKm) : null;

  return {
    ours,
    truth,
    both,
    differenceKm,
    // Ours over the SAME span the odometer covers — the two halves of the
    // difference, so the sentence below can name what was compared.
    oursInTruthSpanKm: numOrNull(usage?.crossCheck?.oursInTruthSpanKm),
    comparedWindow: usage?.crossCheck?.comparedSpan || null,
    comparedWindowLabel: windowLabel(usage?.crossCheck?.comparedSpan),
    // The coverage gap: our distance in hours no odometer window covers. Kept
    // as its own number and its own words, never merged into the difference.
    oursOutsideTruthKm: numOrNull(usage?.crossCheck?.oursOutsideTruthKm),
    coverageNote: usage?.crossCheck?.oursOutsideTruthReason || null,
    // True only when both sides have a number and they are not equal. No
    // tolerance band: any difference is worth showing, and the size decides
    // whether it is interesting, not whether it exists.
    disagrees: both && differenceKm !== 0 && differenceKm != null,
    // Names the side that is MISSING, not the one that answered — the reader
    // needs to know what would have to arrive for the comparison to exist.
    comparisonUnavailableBecause: (() => {
      if (both || !usage) return null;
      if (!ours.present && !truth.present) {
        return 'Neither the telemetry tiles nor the odometer reconciliation holds a row for this truck.';
      }
      return ours.present
        ? 'The odometer reconciliation holds no row for this truck, so there is nothing to compare the tiles against.'
        : 'The telemetry tiles hold no row for this truck, so there is nothing to compare the odometer against.';
    })(),
  };
}

function numOrNull(value) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  return round2(Number(value));
}

function oursWindow(ours) {
  if (!ours) return null;
  return { from: ours.coveredFrom, to: ours.coveredTo };
}

function truthWindow(truth) {
  if (!truth) return null;
  return { from: truth.coveredFrom, to: truth.coveredTo };
}

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * The km/L tile. Ours only, because ours is the only figure where both halves
 * of the ratio come from the same system. The truth block arrives with a null
 * km/L and a written reason; we print the reason instead of hiding the gap.
 */
export function kplTiles(usage) {
  const ours = reading(usage?.ours?.kmPerL, 'FLEETEDGE_INSIGHT_TILES', oursWindow(usage?.ours), {
    basis: 'Σkm ÷ ΣL over the tiles in this window',
    litres: usage?.ours?.litres ?? null,
    km: usage?.ours?.km ?? null,
    windows: usage?.ours?.windows ?? 0,
    granularity: granularityLabel(usage?.ours?.providers, usage?.ours?.windows),
  });

  return {
    ours,
    truth: reading(usage?.truth?.kmPerL, 'ODOMETER_WINDOW', truthWindow(usage?.truth), {
      reason: usage?.truth?.kmPerLReason || null,
    }),
    // Stated on the tile, because a reader who sees one km/L and no caveat
    // will assume the other source agrees.
    singleSourceNote:
      'The only km/L on this page. The odometer side has no litres of its own — fuel-register litres are fill-ups, not burn — so the two are not divided into a second ratio here.',
  };
}

/**
 * The SAP tile. BD's contract value per lane, never averaged.
 * A lane carrying more than one value is the interesting case, so it is
 * surfaced as its own warning rather than collapsed into the list.
 */
export function sapTiles(usage) {
  const lanes = (usage?.sap?.lanes || []).map((lane) => ({
    lane: `${lane.fromLabel} → ${lane.toLabel}`,
    fromLabel: lane.fromLabel,
    toLabel: lane.toLabel,
    values: Array.isArray(lane.sapKmValues) ? lane.sapKmValues : [],
    multiple: (lane.sapKmValues || []).length > 1,
    listedWithoutSap: Boolean(lane.listedWithoutSap),
    source: lane.source,
  }));

  const withValues = lanes.filter((l) => l.values.length > 0);
  const multiple = lanes.filter((l) => l.multiple);

  return {
    lanes,
    source: 'LANE_SAP_SHEET',
    sourceLabel: sourceLabel('LANE_SAP_SHEET'),
    laneCount: lanes.length,
    populatedCount: withValues.length,
    multiple,
    hasAny: lanes.length > 0,
    // A lane's SAP km belongs to the lane, not to this truck. The page shows
    // the sheet as the org holds it, and says that, rather than implying the
    // truck earns that figure on every run.
    scopeNote:
      'These are BD’s contract kilometres for each lane, not this truck’s earnings. A lane with more than one listed value is shown as every value the sheet carries — it is never averaged here and never edited from this page.',
  };
}

/** The header's one-line km/L, or null when ours has no litres to divide. */
export function headerKpl(usage) {
  const kpl = usage?.ours?.kmPerL;
  if (kpl == null || !Number.isFinite(Number(kpl))) return null;
  return {
    value: Number(kpl),
    label: `${fmt(kpl, 2)} km/L`,
    sourceLabel: sourceLabel('FLEETEDGE_INSIGHT_TILES'),
    windowLabel: windowLabel(oursWindow(usage?.ours)),
  };
}

/**
 * The whole page's tiles, built once so the header, the overview and the tests
 * all read the same objects.
 */
export function buildUsageTiles(usage) {
  const distance = distanceTiles(usage);
  const kpl = kplTiles(usage);
  const sap = sapTiles(usage);

  return {
    distance,
    kpl,
    sap,
    header: headerKpl(usage),
    // No single headline number for "how well is this truck doing". Each of
    // the three tiles stands on its own source.
    hasAnything: distance.both || kpl.ours.present || sap.hasAny,
  };
}