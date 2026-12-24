import { tollDateSelection } from './tollsDates';

const OBJECT_ID = /^[a-f0-9]{24}$/i;
export function clearTollParams(params) {
  for (const key of ['toll', 'tollFrom', 'tollTo', 'tollDates', 'tollTruck']) params.delete(key);
  return params;
}
export function tollTrackLink(plaza, range, truck = 'all', preset = null) {
  if (!plaza?.locationAvailable || !OBJECT_ID.test(plaza.placeId || '')) return null;
  const params = new URLSearchParams({
    view: 'places',
    placesTab: 'places',
    toll: plaza.placeId,
    tollFrom: range.from,
    tollTo: range.to,
  });
  if (truck !== 'all') params.set('tollTruck', truck);
  if (preset) params.set('tollDates', preset);
  return `/live-tracking?${params}`;
}

/** Toll dates do not replace the existing vehicle replay's from/to parameters. */
export function tollSelection(params, now = new Date()) {
  const dates = new URLSearchParams();
  for (const [key, source] of [
    ['from', 'tollFrom'],
    ['to', 'tollTo'],
    ['dates', 'tollDates'],
  ])
    if (params.get(source)) dates.set(key, params.get(source));
  return {
    ...tollDateSelection(dates, now),
    placeId: params.get('toll') || null,
    vehicleId: params.get('tollTruck') || null,
  };
}

export function tollTripTrackLink(trip) {
  if (!trip?.recordAvailable || !trip.registrationNumber || !trip.trackFrom || !trip.trackTo)
    return null;
  const from = Math.min(Date.parse(trip.trackFrom), Date.parse(trip.firstCrossedAt));
  const to = Math.max(Date.parse(trip.trackTo), Date.parse(trip.lastCrossedAt));
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null;
  return `/live-tracking?${new URLSearchParams({
    view: 'places',
    v: trip.registrationNumber,
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    at: trip.lastCrossedAt,
  })}`;
}
