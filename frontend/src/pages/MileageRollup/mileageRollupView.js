/**
 * mileageRollupView — how the ONE fleet-mileage rollup is put on screen.
 *
 * ── The unit ──────────────────────────────────────────────────────────────────────
 * Mileage here is km per LITRE — Σ km ÷ Σ litres over completed fill-to-full
 * cycles. That is the number the empty Vehicles-list column always wanted, the
 * number the 4.0/3.5 bands were written in, and the number every user reads the
 * word "mileage" to mean.
 *
 * The previous build of this file rendered km/DAY as the headline. It rewarded a
 * truck that parks, and it was never what the column said. There is no arithmetic
 * in this file either: the server already did Σ km ÷ Σ L, once.
 *
 * ── The two rules this file exists to enforce ─────────────────────────────────────
 * 1. A ratio is NEVER shown without the km and litres behind it. A "4.2" with no
 *    coverage is a number nobody can argue with, and an unarguable number is the
 *    one this programme is trying to get rid of.
 * 2. `bill` and `ecu` are two measurements that disagree. The screen never shows
 *    one number standing for both, and never folds what the ECU side failed to
 *    cover into the difference.
 */

/** Viewing windows. A range to sum over, never a threshold on what counts. */
export const WINDOW_CHOICES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

export const DEFAULT_WINDOW_DAYS = 30;

/** The unit label that goes on every km/L figure on this page. */
export const UNIT = 'km/L';

const twoDp = (n) => (Math.round(n * 100) / 100).toFixed(2);

/**
 * A ratio as it is printed. `null` — and 0, which no real cycle can produce —
 * print as a dash. A printed `0.00` would read as a measurement: a truck that
 * burned fuel and moved nowhere is a data problem, not an efficiency figure.
 */
export function ratioText(kmPerL) {
  return kmPerL == null || !Number.isFinite(kmPerL) || kmPerL <= 0 ? '—' : twoDp(kmPerL);
}

/**
 * The weight behind a ratio, in words. This is what makes a number arguable.
 *
 * @param {{km:number, litres:number, cycles:number}} parts
 */
export function coverageText(parts) {
  if (!parts) return '';
  const km = parts.km ?? 0;
  const litres = parts.litres ?? 0;
  const cycles = parts.cycles ?? 0;
  const cycleWord = cycles === 1 ? 'cycle' : 'cycles';
  return `${km.toLocaleString('en-IN')} km · ${litres.toLocaleString('en-IN')} L · ${cycles} ${cycleWord}`;
}

/**
 * One cell: the ratio, its coverage, and — when there is no ratio — the reason in
 * words.
 *
 * state:
 *   'ok'        a ratio, standing on the km/litres/cycles printed beneath it
 *   'withheld'  the cycles are real, there are just not enough of them to be
 *               comparable to the ones around it — the reason is in words
 *   'no-data'   no completed fill-to-fill cycle in this window at all
 *
 * @param {object} truck one entry of `kmPerLitre.byRegistration`
 */
export function truckCell(truck) {
  const coverage = coverageText(truck);

  if (truck?.published && truck?.kmPerL != null) {
    return {
      state: 'ok',
      value: ratioText(truck.kmPerL),
      detail: `${coverage} billed`,
    };
  }
  if (!truck || !(truck.cycles > 0)) {
    return { state: 'no-data', value: '—', detail: 'no completed fill-to-fill cycle in this window' };
  }
  return {
    state: 'withheld',
    value: '—',
    // The server's reason, in words, with the numbers in it.
    detail: truck.withheldReason || `${coverage} — not enough evidence to publish`,
  };
}

/**
 * The gap between the billed ratio and the ECU ratio — a DIFFERENCE, never an
 * average. Null when the ECU side has nothing over the matched span: a
 * difference against a missing number is not a difference.
 */
export function gapText(gap) {
  if (!gap || gap.kmPerL == null) return null;
  const sign = gap.kmPerL > 0 ? '+' : '−';
  const pct =
    gap.pctOfEcu == null
      ? ''
      : ` (${gap.pctOfEcu > 0 ? '+' : '−'}${Math.abs(gap.pctOfEcu).toFixed(1)}% vs ECU)`;
  return `${sign}${Math.abs(gap.kmPerL).toFixed(2)} ${UNIT}${pct}`;
}

/** What the ECU side did not cover, in words. Never inside the difference. */
export function uncoveredText(ecuUncovered) {
  if (!ecuUncovered || ecuUncovered.note) return ecuUncovered?.note ?? null;
  return null;
}

/** The four fleet cards. Bill and ECU are two cards, never one that picks a winner. */
export function fleetCards(rollup) {
  const k = rollup?.kmPerLitre;
  const fleet = k?.fleet;
  const learned = k?.learned ?? {};
  const hasGate = Object.values(learned.groups ?? {}).some((g) => g?.minCycles != null);

  return [
    {
      key: 'fleet',
      label: `Fleet — billed (${UNIT})`,
      cell: {
        state: fleet?.kmPerL == null ? 'no-data' : 'ok',
        value: ratioText(fleet?.kmPerL),
        detail: coverageText(fleet),
      },
      note: 'Σ km ÷ Σ litres over every completed fill-to-fill cycle in the window. Not the average of each truck’s km/L.',
    },
    {
      key: 'ecu',
      label: `Fleet — ECU (${UNIT})`,
      cell: {
        state: k?.ecu?.kmPerL == null ? 'no-data' : 'ok',
        value: ratioText(k?.ecu?.kmPerL),
        detail: coverageText({ ...(k?.ecu ?? {}), cycles: undefined }),
      },
      note: 'Telemetry, summed only over the same cycle spans the billed figure counted.',
    },
    {
      key: 'gap',
      label: 'Difference',
      cell: {
        state: k?.gap?.kmPerL == null ? 'no-data' : 'ok',
        value: gapText(k?.gap) ?? '—',
        detail: k?.gap?.over ?? '',
      },
      note: k?.ecuUncovered?.note ?? 'Billed minus ECU. The two are never averaged into one figure.',
    },
    {
      key: 'gate',
      label: 'Published from',
      cell: {
        state: hasGate ? 'ok' : 'withheld',
        value: hasGate ? 'a learned bar' : 'not learned yet',
        detail: gateSummaryText(learned),
      },
      note: 'Each duty group’s evidence bar is learned from that group’s own trucks and re-learned nightly. No constant cut-off.',
    },
  ];
}

/** The learned bars in one sentence, with the numbers. */
export function gateSummaryText(learned = {}) {
  const parts = [];
  for (const g of ['0', '1']) {
    const gate = learned.groups?.[g];
    if (!gate || gate.minCycles == null) continue;
    parts.push(
      `${gate.minCycles} cycles / ${Number(gate.minKm ?? 0).toLocaleString('en-IN')} km / ${Number(
        gate.minLitres ?? 0,
      ).toLocaleString('en-IN')} L for short-haul group ${g}`,
    );
  }
  if (parts.length === 0) return 'No duty group in this fleet has enough measured trucks to learn a bar yet.';
  return parts.join('; ');
}

/** The gate in words, for the page's footnote. */
export function gateNote(rollup) {
  const k = rollup?.kmPerLitre;
  if (!k) return 'No km/L is available for this window.';
  const duty = k.duty?.cutKmPerCycle;
  const dutyText =
    duty == null
      ? 'no duty split could be learned from this fleet’s own cycle distances'
      : `trucks are split at ${duty.toLocaleString('en-IN')} km per fill-to-fill cycle`;
  return (
    `A km/L is published only past an evidence bar LEARNED per duty group from that group’s own trucks ` +
    `(${gateSummaryText(k.learned ?? {})}), re-learned nightly. ${dutyText.charAt(0).toUpperCase()}${dutyText.slice(1)}. ` +
    'Nothing else is thresholded — the window you pick is only how much history is summed, and a truck below the bar is ' +
    'reported with its reason rather than quietly sorted to the bottom.'
  );
}

/** The duty-group breakdown rows, each with its own km and litres. */
export function groupRows(rollup) {
  const groups = rollup?.kmPerLitre?.groups ?? [];
  return groups.map((g) => ({
    key: `group-${g.group}`,
    label: g.label,
    kmPerL: ratioText(g.kmPerL),
    coverage: coverageText(g),
    vehicles: `${g.vehiclesCounted}/${g.vehicles}`,
    ranked: g.ranked,
    note: g.ranked
      ? `${g.vehiclesCounted} of ${g.vehicles} trucks published a km/L here.`
      : g.excludeNote,
  }));
}

/** The per-truck table rows, ranked only inside a duty group. */
export function truckRows(rollup) {
  const k = rollup?.kmPerLitre;
  const ranking = k?.ranking ?? [];
  const withheld = k?.withheld ?? [];

  const published = ranking.map((t) => ({
    key: t.registrationNumber,
    registrationNumber: t.registrationNumber,
    model: t.model,
    dutyGroup: t.dutyGroup,
    rank: t.rank,
    cell: truckCell({ ...t, published: true }),
    variance: varianceText(t),
    withheld: false,
  }));

  const notPublished = withheld.map((t) => ({
    key: t.registrationNumber,
    registrationNumber: t.registrationNumber,
    model: t.model,
    dutyGroup: t.dutyGroup,
    rank: null,
    cell: truckCell({ ...t, published: false }),
    variance: null,
    withheld: true,
  }));

  return [...published, ...notPublished].sort((a, b) => {
    // Grouped, then ranked: a quarry tipper is never listed against a tractor.
    if (a.dutyGroup !== b.dutyGroup) return (a.dutyGroup ?? 0) - (b.dutyGroup ?? 0);
    if (a.rank != null && b.rank != null) return a.rank - b.rank;
    if (a.rank != null) return -1;
    if (b.rank != null) return 1;
    return String(a.registrationNumber).localeCompare(String(b.registrationNumber));
  });
}

/** Actual against the truck's own expected km/L — a percentage, never a band. */
export function varianceText(truck) {
  if (truck?.variancePct == null || !Number.isFinite(truck.variancePct)) return null;
  const sign = truck.variancePct > 0 ? '+' : '−';
  return `${sign}${Math.abs(truck.variancePct).toFixed(1)}% vs its own expected ${ratioText(truck.expectedKmPerL)}`;
}