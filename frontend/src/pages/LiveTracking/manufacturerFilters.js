/** Normalize known makes without guessing manufacturer from model or registration. */
export function normalizeManufacturer(value) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!name || name.toUpperCase() === 'UNKNOWN') return '';
  if (/^tata(?: motors)?$/i.test(name)) return 'Tata';
  if (/^ashok[\s-]*leyland$/i.test(name)) return 'Ashok Leyland';
  return name;
}

/**
 * The live map's top filter groups by telematics SOURCE, not make: a truck is
 * bucketed by the vendor whose feed is driving its live row. WheelsEye is a
 * make-agnostic GPS vendor (it sends no chassis/make), so every WheelsEye-fed
 * truck — whatever it is built as — lands in one 'WheelsEye' bucket. FleetEdge
 * (Tata) and iALERT (Ashok Leyland) feeds are make-specific, so those rows keep
 * their manufacturer label (Tata / Ashok Leyland / …). A truck with neither a
 * provider nor a resolved make falls back to 'Unclassified'.
 */
export function vehicleBucket(vehicle) {
  if (vehicle?.provider === 'WHEELSEYE') return 'WheelsEye';
  return vehicle?.manufacturer || 'Unclassified';
}

// Empty selection means all, including manufacturers added in the future.
export function toggleManufacturer(selected, name) {
  return selected.includes(name) ? selected.filter((item) => item !== name) : [...selected, name];
}

/**
 * Icon mark for a source bucket: the live filter shows this coloured square in
 * place of the name, with the full name revealed on hover. `kind` selects the
 * brand colour (shared with the Fleet connections provider marks); `short` is
 * the glyph text. Unknown makes fall back to their first two letters.
 */
export function sourceMark(name) {
  const value = typeof name === 'string' ? name.trim() : '';
  if (/^tata(?: motors)?$/i.test(value)) return { kind: 'tata', short: 'TATA' };
  if (/^ashok[\s-]*leyland$/i.test(value)) return { kind: 'al', short: 'AL' };
  if (/^wheels\s*eye$/i.test(value)) return { kind: 'we', short: 'WE' };
  if (!value || /^unclassified$/i.test(value)) return { kind: 'other', short: '—' };
  const short = value.replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase() || value.slice(0, 2);
  return { kind: 'other', short };
}
