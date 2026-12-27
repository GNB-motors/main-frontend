import { DASH } from '../../utils/redesign/format';

/** A figure in Indian grouping; a dash when nobody measured it, never 0. */
export function num(v, digits = 0, minDigits = digits) {
  if (v == null || !Number.isFinite(v)) return DASH;
  return v.toLocaleString('en-IN', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: digits,
  });
}

export const wholeKm = (v) => num(v);

/** "≈ 736": km measured by GPS instead of the odometer. */
export const withApprox = (text, approx) => (approx && text !== DASH ? `≈ ${text}` : text);
