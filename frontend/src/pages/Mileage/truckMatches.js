/** "WB11J8562 · Signa 4825" — the text a truck is shown and searched by. */
export const truckLabel = (t) => `${t.registrationNumber}${t.model ? ` · ${t.model}` : ''}`;

/**
 * Trucks whose plate or model contains what was typed, in list order. Nothing
 * typed lists every truck, so the same field works as a plain picker.
 */
export function truckMatches(trucks, query, limit = Infinity) {
  const q = String(query || '')
    .trim()
    .toLowerCase();
  const list = trucks || [];
  return (q ? list.filter((t) => truckLabel(t).toLowerCase().includes(q)) : list).slice(0, limit);
}
