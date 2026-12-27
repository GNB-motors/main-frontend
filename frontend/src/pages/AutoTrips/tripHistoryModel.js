/** What the Stop history view shows and offers as filters. Pure. */

const REASONS = {
  LOAD: 'Loading',
  LOADING: 'Loading',
  UNLOAD: 'Unloading',
  UNLOADING: 'Unloading',
  FUEL: 'Fuel',
  REST: 'Rest',
  OVERNIGHT: 'Overnight stay',
  SERVICE: 'Service',
  TOLL: 'Toll',
  QUEUE: 'Waiting in a queue',
};

/** Why the truck stood there; null when the system could not tell. */
export const reasonText = (purpose) => REASONS[purpose] || null;

/** Where it was; a register trip has no place of its own, so it shows its route. */
export function placeText(item) {
  if (item.kind !== 'REGISTER_TRIP') return item.place?.name ?? 'Place not known';
  const { from, to, driver } = item.register ?? {};
  return `${from ?? '—'} → ${(to ?? []).join(', ') || '—'}${driver ? ` · ${driver}` : ''}`;
}

const HOUR = 60;
const STAYS = [
  { key: '', label: 'Any' },
  { key: '30', label: '30 min or more' },
  ...[1, 3, 6, 12, 24].map((hours) => ({
    key: String(hours * HOUR),
    label: `${hours} ${hours === 1 ? 'hour' : 'hours'} or more`,
  })),
];

/** Whole minutes from the URL; anything else is no minimum. */
export function readMinStay(value) {
  const minutes = Number(value);
  return Number.isInteger(minutes) && minutes > 0 ? minutes : 0;
}

/** The stay choices, with the one of the link when it is not a usual one. */
export function stayOptions(minutes) {
  if (!minutes || STAYS.some((stay) => stay.key === String(minutes))) return STAYS;
  return [...STAYS, { key: String(minutes), label: `${minutes} min or more` }];
}

/** The trucks to choose from. A plate of a link that is not in the list stays a choice. */
export function truckOptions(vehicles, plate) {
  const trucks = vehicles
    .filter((row) => row?._id && row.registrationNumber)
    .map((row) => ({ key: row._id, label: row.registrationNumber }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const unknown = plate && !trucks.some((truck) => truck.label.toUpperCase() === plate);
  return [
    { key: '', label: 'All trucks' },
    ...(unknown ? [{ key: plate, label: plate }] : []),
    ...trucks,
  ];
}

/** The places with a visit in the period, the most visited first, as the API sends them. */
export function placeOptions(countsByPlace, siteId) {
  const places = (Array.isArray(countsByPlace) ? countsByPlace : [])
    .filter((entry) => entry?.place?.id)
    .map((entry) => ({
      key: entry.place.id,
      label: `${entry.place.name || 'Place without a name'} (${entry.visits})`,
    }));
  const unknown = siteId && !places.some((place) => place.key === siteId);
  return [
    { key: '', label: 'All places' },
    ...(unknown ? [{ key: siteId, label: 'Selected place' }] : []),
    ...places,
  ];
}

const TRIP_PATH = /^\/(?:auto-)?trips\/([^/?#]+)/;

/**
 * The two links of a visit, both to the trip page, which can come back to this
 * list. The API's own replay path (/trips/<id>/track) has no page: the trip page
 * replays the trip when it is opened with play=1.
 */
export function visitLinks(item, returnTo) {
  const open = (to, extra = {}) => {
    const id = TRIP_PATH.exec(to || '')?.[1];
    return id ? `/auto-trips/${id}?${new URLSearchParams({ ...extra, returnTo })}` : to || null;
  };
  return { trip: open(item?.trip?.to), map: open(item?.replay?.to, { play: '1' }) };
}
