/**
 * Turning a predictive-ETA payload into what a person reads.
 *
 * Pure on purpose, so the rules that matter can be tested without a browser:
 *
 *  - A prediction is shown WITH its confidence and its evidence, never as a
 *    fact. There is no branch anywhere that prints a time without a label.
 *  - When the evidence is thin the UI says so in words. It never substitutes a
 *    number, and it never rounds "not enough evidence" into a time.
 *  - A leg is priced per ROAD CLASS, and each leg reports the measured speed and
 *    the number of samples behind it, so a reader can see that the number came
 *    from this fleet's own drives.
 */

/** One-line "how sure are we", in words. */
export const CONFIDENCE_LABEL = {
  HIGH: 'High confidence',
  MEDIUM: 'Medium confidence',
  LOW: 'Low confidence',
  NONE: 'No prediction',
};

/** What the prediction is based on, in the words a manager would use. */
export const BASIS_LABEL = {
  PLACE_INTENT: 'a booked trip for this vehicle',
  OWN_HABIT: "this vehicle's own past runs",
  ORG_MODAL: "your fleet's usual destination from there",
  NO_HISTORY: 'no history yet',
  NO_ORIGIN: 'the origin is not known yet',
};

export const STATUS_HEADLINE = {
  MEASURED: 'Predicted arrival',
  NO_DESTINATION: 'No destination yet',
  NO_CORRIDOR: 'Not on a learned road yet',
  NOT_ENOUGH_EVIDENCE: 'Not enough evidence yet',
  DISABLED: 'Predictive ETA is off',
};

/** Clock time in IST — every ETA window in this feature is an IST window. */
export function timeIst(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

/** "4 h 12 m" from a number of hours. */
export function durationText(hours) {
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours < 0) return null;
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} m`;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

/**
 * The headline a card shows, plus everything behind it.
 *
 * @param {object} data - the /predictive-eta/vehicle payload
 * @returns {{ status, headline, time, window, confidence, confidenceText,
 *   basis, basisText, reason, destination, legs, evidence, shown }}
 *   `shown` is false whenever there is no measurement to show, so a caller
 *   cannot accidentally render a time it does not have.
 */
export function readEta(data) {
  const status = data?.status || 'NOT_ENOUGH_EVIDENCE';
  const destination = data?.destination || null;
  const legs = Array.isArray(data?.legs) ? data.legs : [];
  const level = data?.confidence?.level || 'NONE';

  const out = {
    status,
    headline: STATUS_HEADLINE[status] || STATUS_HEADLINE.NOT_ENOUGH_EVIDENCE,
    time: null,
    window: null,
    confidence: level,
    confidenceText: CONFIDENCE_LABEL[level] || CONFIDENCE_LABEL.NONE,
    basis: destination?.basis || null,
    basisText: BASIS_LABEL[destination?.basis] || null,
    destinationName: destination?.prediction?.name || destination?.prediction?.siteId || null,
    reason: data?.reason || null,
    legs,
    evidence: data?.evidence || {},
    shown: status === 'MEASURED' && Boolean(data?.predictedArrivalAt),
  };

  if (!out.shown) return out;

  out.time = timeIst(data.predictedArrivalAt);
  const from = timeIst(data.bandStartAt);
  const to = timeIst(data.bandEndAt);
  out.window = from && to ? `${from}–${to} IST` : null;
  out.remaining = durationText(data.predictedRemainingHours);
  return out;
}

/**
 * One line saying how the confidence was reached, with the counts behind it.
 * Returns null when there is nothing measured to report — a confidence label
 * with no evidence under it is decoration.
 */
export function confidenceEvidenceText(eta) {
  if (!eta?.shown) return null;
  const bits = [];
  if (eta.basis === 'OWN_HABIT') {
    const e = eta.evidence?.destination || {};
    if (typeof e.ownArrivals === 'number' && typeof e.share === 'number') {
      bits.push(`${e.ownArrivals} of this truck's own past runs went there (${Math.round(e.share * 100)}%)`);
    }
  } else if (eta.basis === 'PLACE_INTENT') {
    bits.push('a booked trip already says so');
  } else if (eta.basis === 'ORG_MODAL') {
    bits.push("your fleet's usual destination from there — not this truck's habit");
  }

  const priced = (eta.legs || []).filter((l) => l.learned && l.medianKph != null);
  if (priced.length) {
    const samples = priced.reduce((s, l) => s + (l.sampleCount || 0), 0);
    bits.push(`speeds measured from ${samples} of your own matched drives`);
  }
  return bits.length ? bits.join(' · ') : null;
}

/**
 * The legs, each with the class it crosses and the measurement behind it.
 * An unpriced leg keeps its reason, because "not enough evidence" is the
 * honest answer for it and hiding it would hide the gap.
 */
export function readLegs(legs) {
  return (legs || []).map((leg, i) => ({
    key: `${i}-${leg.startEdgeKey || leg.roadClass || 'leg'}`,
    roadClass: leg.roadClass || 'unclassified',
    lengthKm: typeof leg.lengthMetres === 'number' ? leg.lengthMetres / 1000 : null,
    learned: Boolean(leg.learned),
    medianKph: leg.medianKph ?? null,
    sampleCount: leg.sampleCount ?? 0,
    reason: leg.reason || null,
  }));
}

const KM1 = (v) => (typeof v === 'number' ? `${v.toFixed(1)} km` : '—');

/** A single leg as one line of text, for tests and for the compact card. */
export function legText(leg) {
  if (!leg.learned) return `${leg.roadClass} · ${KM1(leg.lengthKm)} — ${leg.reason || 'no measured speed'}`;
  return `${leg.roadClass} · ${KM1(leg.lengthKm)} · ${Math.round(leg.medianKph)} km/h measured`;
}