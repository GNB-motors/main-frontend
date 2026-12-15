/**
 * The Daily report's truck filter. An empty pick means every truck (the
 * default). Plates are compared without spaces or case, so "wb 11 k 9162",
 * "WB11K9162" and "9162" all find the same truck.
 */

export const plateKey = (reg) =>
  String(reg || '')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase();

/** "WB11K9162" → "WB 11 K 9162"; anything else is shown as written. */
export function spacedPlate(reg) {
  const key = plateKey(reg);
  const m = key.match(/^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/);
  return m ? `${m[1]} ${m[2]} ${m[3]} ${m[4]}` : String(reg || '');
}

/** Every truck once, sorted, from any list of plates. */
export function truckOptions(plates) {
  const seen = new Map();
  (Array.isArray(plates) ? plates : []).forEach((reg) => {
    const key = plateKey(reg);
    if (key && !seen.has(key)) seen.set(key, key);
  });
  return [...seen.values()].sort();
}

/** The trucks whose plate holds the typed text. */
export function searchTrucks(options, query) {
  const q = plateKey(query);
  return q ? options.filter((reg) => reg.includes(q)) : options;
}

/** Add the truck if it is not picked, take it out if it is. */
export function togglePick(picked, reg) {
  const key = plateKey(reg);
  return picked.includes(key) ? picked.filter((r) => r !== key) : [...picked, key];
}

/** A pick read from the page URL (`?trucks=A,B`): cleaned, de-duplicated, sorted. */
export function pickFromParam(raw) {
  return truckOptions(String(raw || '').split(','));
}

/** Keep only the picked trucks' rows; no pick keeps every row. */
export function keepPicked(rows, picked, regOf = (r) => r.reg) {
  if (!picked.length) return rows;
  const set = new Set(picked);
  return rows.filter((row) => set.has(plateKey(regOf(row))));
}
