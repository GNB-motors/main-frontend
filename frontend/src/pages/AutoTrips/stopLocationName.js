export function stopLocationName(place, name = null) {
  if (!place?.label || place.source === 'UNMAPPED') return null;
  // Landmark results carry the town in `sub`; other sources use it for
  // distance, type or truck counts, so those must never become a city.
  const city = place.city || (place.kind === 'LANDMARK' ? place.sub : null);
  const label = name || place.label;
  return city && city.toLocaleLowerCase() !== label.toLocaleLowerCase()
    ? `${city} - ${label}`
    : label;
}
