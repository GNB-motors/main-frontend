import { decimal, inr, minutes } from './drFormat';
import { spacedPlate } from './truckFilterModel';

/**
 * The lines of the "Extra diesel cost" card as [copy key, values] pairs; the
 * page picks the words in the app language. Three things are never mixed:
 * what was measured, what only the key signal says, and what nobody measured.
 */

const MAX_PLATES = 5;
const hours = (h) => minutes(h * 60);

/** Was nothing at all checked for this part? Then it has no amount, not ₹0. */
export function partUnchecked(part) {
  if (part.compared) return part.compared.compared === 0;
  if (part.measured) return part.measured.trucks > 0 && part.measured.engineTrucks === 0;
  return false;
}

export function diesel7DayLine(part) {
  const c = part.compared;
  if (!c?.trucks) return null;
  if (!c.compared) return ['dieselNotCompared', { total: c.trucks }];
  return c.aboveRange > 0
    ? ['dieselCompared', { a: c.compared, total: c.trucks, b: c.aboveRange }]
    : ['dieselComparedNone', { a: c.compared, total: c.trucks }];
}

export function idleCostLine(part) {
  if (part.key !== 'excessIdling' || part.measuredHours == null || partUnchecked(part)) return null;
  const h = decimal(part.measuredHours + (part.estimatedHours || 0));
  return part.idleThresholdMin == null
    ? ['idleCoversAny', { h }]
    : ['idleCovers', { h, limit: part.idleThresholdMin }];
}

export function shortStopsLine(part, t) {
  const s = part.shortStops;
  if (!(s?.stops > 0) || s.hours == null) return null;
  const vars = {
    h: decimal(s.hours),
    n: s.stops,
    cost: s.rupees == null ? t('costUnknown') : inr(s.rupees),
  };
  return part.idleThresholdMin == null
    ? ['idleShortAny', vars]
    : ['idleShort', { ...vars, limit: part.idleThresholdMin }];
}

/** The title over the key-on time, or null when there is none. */
export function keyOnTitle(part) {
  if (!(part.ignitionHours > 0)) return null;
  const h = decimal(part.ignitionHours);
  return part.potentialRupees == null
    ? ['keyOnTitleNoCost', { h }]
    : ['keyOnTitle', { h, cost: inr(part.potentialRupees) }];
}

/** One truck's key-on time, its long stops apart from its short ones. */
export function keyOnSplit(truck, limit) {
  if (limit == null || truck.longHours == null || truck.shortHours == null) return null;
  return ['keyOnSplit', { limit, long: hours(truck.longHours), short: hours(truck.shortHours) }];
}

export function plateList(plates, t) {
  const shown = plates.slice(0, MAX_PLATES).map(spacedPlate);
  if (plates.length > shown.length) shown.push(t('more', { n: plates.length - shown.length }));
  return shown.join(', ');
}

const REASONS = ['KEY_ALWAYS_ON', 'KEY_NEVER_ON_STANDING', 'NO_ENGINE_SIGNAL', 'NO_DATA'];
const plateOf = (truck) => truck.registrationNumber;

function deadSignalLines(trucks, t) {
  const has = (truck, signal) => (truck.signals || []).includes(signal);
  const line = (key, rows) =>
    rows.length ? [key, { list: plateList(rows.map(plateOf), t) }] : null;
  const both = trucks.filter((x) => has(x, 'speed') && has(x, 'odometer'));
  const rest = trucks.filter((x) => !both.includes(x));
  return [
    line('signalsDead', both),
    line(
      'signalsDeadSpeed',
      rest.filter((x) => has(x, 'speed')),
    ),
    line(
      'signalsDeadKm',
      rest.filter((x) => has(x, 'odometer')),
    ),
  ];
}

/**
 * Why the engine running is not measured, truck by truck: together with the
 * measured trucks every truck of the fleet is in one of these lines.
 * null when the server did not say, or every truck is measured.
 */
export function notMeasuredLines(measured, t) {
  if (!measured?.trucks) return null;
  const n = measured.trucks - (measured.engineTrucks ?? 0);
  const none = measured.notMeasured || [];
  const byReason = REASONS.map((reason) => {
    const plates = none.filter((x) => x.reason === reason).map(plateOf);
    return plates.length ? [`r_${reason}`, { list: plateList(plates, t) }] : null;
  });
  const lines = [
    measured.keyOnTrucks > 0 ? ['idleKeyOnly', { n: measured.keyOnTrucks }] : null,
    ...byReason,
    ...deadSignalLines(measured.signalsNotWorking || [], t),
  ].filter(Boolean);
  if (!lines.length) return null;
  return { title: n > 0 ? ['idleNotMeasured', { n, total: measured.trucks }] : null, lines };
}
