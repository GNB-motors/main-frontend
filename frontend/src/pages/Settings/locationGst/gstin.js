/**
 * GSTIN format check, the same rule as the backend (main-backend
 * app/utils/gstin.js, handoff doc §5.3 E6): 15 letters/digits, a real state
 * code (01–38 or 97) and the mod-36 check character. The middle is not
 * pattern-checked: TDS and government GSTINs carry a TAN there.
 * Pure; tested in gstin.test.js.
 */
const CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function checkCharacter(first14) {
  let sum = 0;
  for (let i = 0; i < 14; i += 1) {
    const value = CHARSET.indexOf(first14[i]);
    if (value < 0) return null;
    const weighted = value * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(weighted / 36) + (weighted % 36);
  }
  return CHARSET[(36 - (sum % 36)) % 36];
}

function validStateCode(code) {
  const n = Number(code);
  return /^\d{2}$/.test(code) && ((n >= 1 && n <= 38) || n === 97);
}

/** `{ valid, gstin, reason, stateCode }`; an empty value is valid (the field is optional). */
export function checkGstin(raw) {
  const gstin = String(raw ?? '')
    .trim()
    .toUpperCase();
  if (!gstin) return { valid: true, empty: true, gstin, reason: null, stateCode: null };
  if (gstin.length !== 15) {
    return {
      valid: false,
      gstin,
      reason: `A GSTIN has 15 characters (this has ${gstin.length})`,
      stateCode: null,
    };
  }
  if (!/^[0-9A-Z]{15}$/.test(gstin)) {
    return { valid: false, gstin, reason: 'A GSTIN has only letters and digits', stateCode: null };
  }
  const stateCode = gstin.slice(0, 2);
  if (!validStateCode(stateCode)) {
    return { valid: false, gstin, reason: `${stateCode} is not a GST state code`, stateCode: null };
  }
  if (checkCharacter(gstin.slice(0, 14)) !== gstin[14]) {
    return {
      valid: false,
      gstin,
      reason: 'The last character does not match the GSTIN check digit — check for a typo',
      stateCode,
    };
  }
  return { valid: true, gstin, reason: null, stateCode };
}
