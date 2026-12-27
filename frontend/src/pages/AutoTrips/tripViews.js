/**
 * The four views of the Trips page and the filters of its list, read from and
 * written to the URL. Pure.
 *
 * Every link that was ever sent out keeps working: ?tab=history, ?tab=questions,
 * ?status=PLANNED and the older ?status=REPOSITION (now the leg filter).
 */
export const VIEW = {
  TRIPS: 'trips',
  PLACES: 'questions',
  HISTORY: 'history',
  PLANNED: 'planned',
};

/** The status filter. The first four are the tiles above the list as well. */
export const STATUSES = [
  { key: '', label: 'All' },
  { key: 'COMPLETE', label: 'Delivered' },
  { key: 'OPEN', label: 'On the road' },
  // Only real questions belong here; the backend decides what is one.
  { key: 'NEEDS_REVIEW', label: 'Needs your answer' },
  // Only a person moves a trip to these two (on the trip page).
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'DISMISSED', label: 'Rejected' },
];

/** A plant-to-plant run is normal: plants work like warehouses. */
export const PLANT_TO_PLANT = 'REPOSITION';

const PLANNED_STATUS = 'PLANNED';

export function readTripView(params) {
  const tab = params.get('tab');
  if (tab === VIEW.HISTORY || tab === VIEW.PLACES) return tab;
  return params.get('status') === PLANNED_STATUS ? VIEW.PLANNED : VIEW.TRIPS;
}

export function readTripFilters(params) {
  const status = params.get('status') || '';
  return {
    status: STATUSES.some((entry) => entry.key === status) ? status : '',
    leg: [params.get('leg'), status].includes(PLANT_TO_PLANT) ? PLANT_TO_PLANT : '',
    sapVerdict: params.get('sapVerdict') || '',
    dropSiteId: params.get('dropSiteId') || '',
  };
}

/** The URL with some params changed; an empty value removes one. Always from page 1. */
export function withParams(params, changes) {
  const next = new URLSearchParams(params);
  next.delete('page');
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

/** The URL of another view. Period, truck and the list's own filters stay. */
export function viewParams(params, view) {
  const planned = params.get('status') === PLANNED_STATUS;
  if (view === VIEW.PLANNED) return withParams(params, { tab: '', status: PLANNED_STATUS });
  return withParams(params, {
    tab: view === VIEW.TRIPS ? '' : view,
    ...(planned ? { status: '' } : {}),
  });
}

/** The URL with another leg; the old spelling of the filter goes with it. */
export function legParams(params, leg) {
  const old = params.get('status') === PLANT_TO_PLANT;
  return withParams(params, { leg, ...(old ? { status: '' } : {}) });
}
