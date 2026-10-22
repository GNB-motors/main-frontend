/**
 * mileageRollupView — how the ONE fleet-mileage rollup is put on screen.
 *
 * No arithmetic happens in this file either. The server already did
 * Σ km ÷ Σ covered days, once. This only decides what each of the two
 * measurements is called, when a number is withheld and WHY, and how the
 * difference between them is worded.
 *
 * The one rule it exists to enforce in the UI: `ours` and `truth` are two
 * readings of the same truck that disagree, and the screen must never show a
 * single number standing for both.
 */

/** The two distance sources, and what each one actually is. */
export const SOURCES = [
  {
    key: 'ours',
    label: 'Tile feed',
    note: 'Hourly FleetEdge windows plus tagged iALERT daily windows',
    source: 'TILE_FEED',
  },
  {
    key: 'truth',
    label: 'Reconciliation',
    note: 'Nightly odometer windows checked against matched road km',
    source: 'ODO_WINDOWS',
  },
];

/** Viewing windows. A range to sum over, never a threshold on what counts. */
export const WINDOW_CHOICES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

export const DEFAULT_WINDOW_DAYS = 30;

const oneDecimal = (n) => (Math.round(n * 10) / 10).toFixed(1);

/** A rate as it is printed. `null` prints as a dash, never as 0. */
export function rateText(kmPerDay) {
  return kmPerDay == null || !Number.isFinite(kmPerDay) ? '—' : oneDecimal(kmPerDay);
}

/**
 * One source's cell.
 *
 * state:
 *   'ok'        a rate, standing on `coveredDays` measured days
 *   'withheld'  the vehicle has days, but fewer than the org's learned gate —
 *               the days are real, the rate just is not comparable yet
 *   'no-data'   this source has not measured the vehicle at all
 *
 * @param {object} side the `ours` or `truth` block from the API
 * The gate the cell reports against is the one stamped on that source's own
 * block (`side.minCoveredDays`), so the cell never has to be handed the
 * org-level learning separately and can never be shown a gate that was not the
 * one applied.
 *
 * @param {object} side the `ours` or `truth` block from the API
 */
export function sourceCell(side) {
  const kmPerDay = side?.kmPerDay ?? null;
  const coveredDays = side?.coveredDays ?? 0;
  const gate = side?.minCoveredDays ?? null;

  if (kmPerDay != null) {
    return {
      state: 'ok',
      value: rateText(kmPerDay),
      detail: `${oneDecimal(side.km)} km over ${coveredDays} measured day${
        coveredDays === 1 ? '' : 's'
      }`,
    };
  }
  if (coveredDays === 0) {
    return { state: 'no-data', value: '—', detail: 'no measurement in this window' };
  }
  return {
    state: 'withheld',
    value: '—',
    detail: gate == null
      ? `${coveredDays} day${coveredDays === 1 ? '' : 's'} measured, gate not learned yet`
      : `${coveredDays} of the ${gate} days this fleet typically covers`,
  };
}

/** Why the whole vehicle has no rate at all, when it has none. */
export function blankReason(vehicle, learned = {}) {
  if (!vehicle) return 'No measured day in this window.';
  const ours = sourceCell(vehicle.ours);
  const truth = sourceCell(vehicle.truth);
  if (ours.state === 'no-data' && truth.state === 'no-data') {
    return 'Neither the tile feed nor the reconciliation has measured this vehicle in this window.';
  }
  if (vehicle.only === 'OURS') return 'Only the tile feed has enough history for this vehicle.';
  if (vehicle.only === 'TRUTH') return 'Only the reconciliation has enough history for this vehicle.';
  return `Measured days are below the ${learned.ours ?? '—'}-day gate this fleet's own coverage produced.`;
}

/**
 * The gap between the two readings — a difference, never an average.
 * Returns null when only one side has a rate: a difference against a missing
 * number is not a difference.
 */
export function gapText(gap) {
  if (!gap || gap.kmPerDay == null) return null;
  const sign = gap.kmPerDay > 0 ? '+' : '−';
  const pct =
    gap.pctOfTruth == null
      ? ''
      : ` (${gap.pctOfTruth > 0 ? '+' : '−'}${oneDecimal(Math.abs(gap.pctOfTruth))}% vs reconciled)`;
  return `${sign}${oneDecimal(Math.abs(gap.kmPerDay))} km/day${pct}`;
}

/** One table row, shaped for the component. */
export function vehicleRow(vehicle, learned = {}) {
  return {
    key: vehicle.registrationNumber,
    registrationNumber: vehicle.registrationNumber,
    ours: sourceCell(vehicle.ours),
    truth: sourceCell(vehicle.truth),
    gap: gapText(vehicle.gap),
    only: vehicle.only,
    blankReason: vehicle.only || vehicle.gap ? null : blankReason(vehicle, learned),
  };
}

export const vehicleRows = (rollup) =>
  (rollup?.vehicles ?? []).map((v) => vehicleRow(v, rollup?.learned ?? {}));

/**
 * The four fleet cards. `ours` and `truth` are two cards, never one card that
 * picks a winner.
 */
export function fleetCards(rollup) {
  const fleet = rollup?.fleet;
  const learned = rollup?.learned ?? {};
  const ours = sourceCell(fleet?.ours);
  const truth = sourceCell(fleet?.truth);
  return [
    { key: 'ours', label: 'Fleet — tile feed', cell: ours, note: SOURCES[0].note },
    { key: 'truth', label: 'Fleet — reconciliation', cell: truth, note: SOURCES[1].note },
    {
      key: 'gap',
      label: 'Difference',
      cell: { state: fleet?.gap ? 'ok' : 'no-data', value: gapText(fleet?.gap) ?? '—' },
      note: 'Tile feed minus reconciliation. The two are never averaged into one figure.',
    },
    {
      key: 'gate',
      label: 'Reported from',
      cell: {
        state: learned.ours == null ? 'withheld' : 'ok',
        value: learned.ours == null ? 'not learned yet' : `${learned.ours} days`,
      },
      note:
        learned.source === 'DERIVED'
          ? 'Derived from this window, because no nightly gate was stamped on these rows.'
          : 'The fleet\'s own typical measured days, re-learned nightly.',
    },
  ];
}

/** The gate in words, for the page's footnote. */
export function gateNote(learned = {}) {
  if (learned.ours == null && learned.truth == null) {
    return 'No mileage is reported until this fleet has been measured and its typical history learned.';
  }
  const parts = [];
  if (learned.ours != null) parts.push(`${learned.ours} measured days on the tile feed`);
  if (learned.truth != null) parts.push(`${learned.truth} on the reconciliation`);
  const freshness =
    learned.source === 'DERIVED'
      ? ' Derived from this window — no nightly gate was stamped on these rows.'
      : ' Re-learned nightly.';
  return `A rate is published only past the gate this fleet's own coverage produced: ${parts.join(', ')}.${freshness} Nothing else is thresholded — the window you pick is only how much history is summed.`;
}