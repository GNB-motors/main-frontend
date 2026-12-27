import { inr } from '@/utils/formatMoney';
import { hoursLabel } from '../PlaceHub/model/placeLabels';
import { spotMeasured } from './idlingSpotRows.js';

/**
 * What the idling figures could and could not see. `measured` comes from the
 * server (which signal each truck's box sends); an older server sends null and
 * the totals themselves decide.
 */

/** Was the engine of any of these trucks measured at all? */
export function engineMeasured(measured, totals) {
  return measured?.trucks > 0 ? measured.engineTrucks > 0 : spotMeasured(totals);
}

/** "Measured for 2 of 14 trucks", or null when it holds for every truck. */
export function measuredNote(measured) {
  if (!measured?.trucks || measured.engineTrucks >= measured.trucks) return null;
  return `Engine running is measured for ${measured.engineTrucks} of ${measured.trucks} trucks`;
}

const REASON_TEXT = {
  KEY_ALWAYS_ON: 'Key signal is always on, get the wiring checked',
  KEY_NEVER_ON_STANDING: 'Key signal is never on while the truck stands, get the wiring checked',
  NO_ENGINE_SIGNAL: 'GPS box sends no key or engine signal',
  NO_DATA: 'No GPS data received',
};
const SIGNAL_TEXT = { speed: 'speed', odometer: 'km' };

/**
 * One line per reason with its trucks. Together with the measured and the
 * key-on trucks every truck of the fleet is named or counted once.
 */
export function notMeasuredLines(measured) {
  if (!measured) return [];
  const byText = new Map();
  const add = (text, reg) => byText.set(text, [...(byText.get(text) || []), reg]);
  (measured.notMeasured || []).forEach((t) =>
    add(REASON_TEXT[t.reason] || 'Reason not known', t.registrationNumber),
  );
  (measured.signalsNotWorking || []).forEach((t) => {
    const names = (t.signals || []).map((s) => SIGNAL_TEXT[s]).filter(Boolean);
    if (names.length)
      add(
        `${names.join(' and ').replace(/^./, (c) => c.toUpperCase())} signal not working, get the GPS box checked`,
        t.registrationNumber,
      );
  });
  return [...byText].map(([text, plates]) => ({ text, plates }));
}

/** "Key on while standing: 10.3 h, up to ₹871", or null when there is none. */
export function keyOnTitle(totals) {
  if (!(totals.ignitionHours > 0)) return null;
  const cost = totals.potentialRupees == null ? '' : `, up to ${inr(totals.potentialRupees)}`;
  return `Key on while standing: ${hoursLabel(totals.ignitionHours)}${cost}`;
}
