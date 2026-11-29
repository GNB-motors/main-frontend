/**
 * A tank's fuel change as people read it — pure, shared by /fuel-checks and the trip page.
 *
 * Sources report a drop as a size, not a direction (a 289 → 272 L drop arrives as 17), so
 * the tank levels decide the sign; without them a drop is a loss and anything else a gain.
 */
import { formatNumber } from './redesign/format';

/** The signed litres, or null when nothing was reported. */
export function signedFuelChange({ before = null, after = null, change = null, drop = false }) {
  if (before != null && after != null) return after - before;
  if (change == null) return null;
  const size = Math.abs(change);
  return drop ? -size : size;
}

/** "−17 L (289 → 272 L)", or what is known of it. */
export function fuelChangeLine(input) {
  const change = signedFuelChange(input);
  const { before = null, after = null } = input;
  const levels =
    before != null && after != null ? ` (${formatNumber(before)} → ${formatNumber(after)} L)` : '';
  if (change == null) return 'Fuel change not reported';
  const sign = change > 0 ? '+' : change < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(change))} L${levels}`;
}
