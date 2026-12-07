/** A plate with spaces and dashes removed, upper case: `WB 11 J-7362` → `WB11J7362`. */
export default function normalizeReg(value) {
  return value == null
    ? ''
    : String(value)
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase();
}
