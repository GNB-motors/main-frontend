import { radiusLabel } from './placeLabels';

/** Display labels never change the saved name or become an answer. */
export function placeDisplayName(place) {
  const raw = place?.raw || {};
  const locality = raw.locality || {};
  const city = locality.city || raw.address?.locality || raw.city;
  const name = place?.name || '';
  if (!city) return name;
  if (!raw.name && locality.near) {
    const distance =
      Number.isFinite(locality.nearM) && locality.nearM > 0
        ? ` (${radiusLabel(locality.nearM)})`
        : '';
    return `${city} - Near ${locality.near}${distance}`;
  }
  if (name.toLocaleLowerCase() === String(city).toLocaleLowerCase()) return name;
  return `${city} - ${name}`;
}
