import { withParams } from './tripViews';

/** The sorts the server knows. */
const SORT_KEYS = ['vehicle', 'date', 'distance', 'totalDistance', 'duration'];

/**
 * The server sorts the whole list and the URL keeps the choice. A key or a
 * direction the server does not know is ignored: the list opens the way it opens
 * without a sort, and no header claims a direction.
 */
export default function useTripSort(params, setParams) {
  const sortBy = params.get('sortBy');
  const order = params.get('order');
  const sort =
    SORT_KEYS.includes(sortBy) && ['asc', 'desc'].includes(order) ? { sortBy, order } : null;

  // Down, up, and back to the newest first.
  const onSort = (key) => {
    if (sort?.sortBy !== key) setParams(withParams(params, { sortBy: key, order: 'desc' }));
    else if (order === 'desc') setParams(withParams(params, { sortBy: key, order: 'asc' }));
    else setParams(withParams(params, { sortBy: '', order: '' }));
  };
  return { sort, onSort };
}
