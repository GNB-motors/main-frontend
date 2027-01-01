/**
 * What a truck's GPS box sends — the client's reader of the backend's
 * `signals` map ({ position, speed, ignition, odometer, fuel, def, battery,
 * engineHours, service } → OK | LATE | NOT_BELIEVED | NEVER_SENT; main-backend
 * app/modules/vehicleSignals).
 *
 * The rule for every screen: a signal the box never sent is hidden, a late one
 * is shown with its time, one that stands still while the truck drives says
 * "not working". It is decided per truck and per signal, never by the name of
 * the GPS provider. `signals` null (an older backend, or not read yet) means
 * "not known": the screen then behaves as before.
 */

export const SIGNAL_STATE = Object.freeze({
  OK: 'OK',
  LATE: 'LATE',
  NOT_BELIEVED: 'NOT_BELIEVED',
  NEVER_SENT: 'NEVER_SENT',
});

const LABELS = {
  position: 'location',
  speed: 'speed',
  ignition: 'key',
  odometer: 'odometer',
  fuel: 'fuel level',
  def: 'DEF level',
  battery: 'battery',
  engineHours: 'engine hours',
  service: 'service distance',
};
const SIGNALS = Object.keys(LABELS);
const ENGINE_SIGNALS = SIGNALS.filter((s) => !['position', 'speed', 'ignition'].includes(s));

/** The state of one signal, or null when it is not known. */
export function signalState(signals, signal) {
  return signals?.[signal] ?? null;
}

/** True only when the box is KNOWN never to have sent this signal. */
export function neverSent(signals, signal) {
  return signalState(signals, signal) === SIGNAL_STATE.NEVER_SENT;
}

/** True when the sensor stands still while the truck drives. */
export function notWorking(signals, signal) {
  return signalState(signals, signal) === SIGNAL_STATE.NOT_BELIEVED;
}

/** Does the box send any reading from the engine? null = not known. */
export function sendsEngineData(signals) {
  if (!signals) return null;
  return ENGINE_SIGNALS.some((s) => signals[s] != null && !neverSent(signals, s));
}

function listOf(words) {
  if (words.length < 2) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * The one line that stands in for hidden tiles, e.g.
 * "This GPS box sends location, speed and key only". Null when nothing is
 * missing or nothing is known.
 */
export function missingSignalsText(signals) {
  if (!signals) return null;
  const missing = SIGNALS.filter((s) => neverSent(signals, s));
  if (!missing.length) return null;
  const sent = SIGNALS.filter((s) => signals[s] != null && !missing.includes(s));
  if (!sent.length) return 'This GPS box has not sent any reading';
  if (missing.length > sent.length) {
    return `This GPS box sends ${listOf(sent.map((s) => LABELS[s]))} only`;
  }
  return `This GPS box does not send ${listOf(missing.map((s) => LABELS[s]))}`;
}
