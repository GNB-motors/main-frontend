import { toISTDateString } from '../../utils/dateUtils';
import { rangeToParams } from './tripRange';

const LIST_KEYS = [
  'range',
  'from',
  'to',
  'page',
  'status',
  'leg',
  'sapVerdict',
  'dropSiteId',
  'dropName',
  'fuelDrops',
  'vehicleId',
  'search',
  'sortBy',
  'order',
  'returnTo',
];
const listQuery = (params) =>
  new URLSearchParams([...params].filter(([key]) => LIST_KEYS.includes(key)));
const href = (path, params) => `${path}${params.size ? `?${params}` : ''}`;

/** The page of the app a link says to return to; anything else is ignored. */
const returnPath = (params) => {
  const origin = params.get('returnTo');
  return origin?.startsWith('/') && !origin.startsWith('//') && !/[\\\r\n]/.test(origin)
    ? origin
    : null;
};

/** Did the Trips list open this page? */
export const cameFromTrips = (params) => /^\/auto-trips(?:$|\?)/.test(returnPath(params) || '');

export const tripListHref = (params) => {
  const origin = returnPath(params);
  if (origin) return origin;
  return href('/auto-trips', listQuery(params));
};
export const tripDetailHref = (id, params) =>
  href(`/auto-trips/${encodeURIComponent(id)}`, listQuery(params));

/** Trip approvals, with a way back to this list and its filters. */
export const tripApprovalsHref = (returnTo) =>
  `/approvals?${new URLSearchParams({ type: 'trips', returnTo })}`;

/**
 * The Trip report for the period and the truck of this list. The report counts
 * whole days, so an hour in the period is left out; without a period it opens
 * with its own.
 */
export const tripReportHref = ({ range, vehicle, returnTo }) => {
  const params = new URLSearchParams({ report: 'trips' });
  const { from, to } = rangeToParams(range);
  if (from) {
    params.set('from', toISTDateString(from));
    params.set('to', toISTDateString(to ?? new Date()));
  }
  if (vehicle?.id) {
    params.set('vehicle', vehicle.id);
    if (vehicle.plate) params.set('vehicleLabel', vehicle.plate);
  }
  params.set('returnTo', returnTo);
  return `/reports?${params}`;
};
