import { useEffect, useMemo } from 'react';
import { useApi } from '../../hooks/useApi';
import { getVehicleList } from '../../services/vehicleListService';
import { readTripView, VIEW, withParams } from './tripViews';

const plateOf = (value) =>
  String(value || '')
    .trim()
    .toUpperCase();

/**
 * The truck the page is filtered by.
 *
 * Links name a truck in two ways: `vehicleId` (this page) and `vehicle=<plate>`
 * (a truck's own page). The trip list filters by id and the stop history by
 * plate, so both are resolved here. A plate nobody knows goes to the search box
 * of the trip list, which finds plates: `onUnknownPlate` gets it.
 */
export default function useTripVehicle(params, setParams, onUnknownPlate) {
  const idParam = params.get('vehicleId') || '';
  const plateParam = params.get('vehicle') || '';
  const view = readTripView(params);
  // The stop history offers the trucks as a filter; the other views need the
  // list only to name or find the truck of the link.
  const needed = view === VIEW.HISTORY || Boolean(idParam || plateParam);
  const { data, loading, error } = useApi((signal) => getVehicleList({ signal }), [], {
    enabled: needed,
    scopeKey: 'trip-page-vehicles',
  });

  const vehicles = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const byId = vehicles.find((row) => row?._id === idParam);
  const byPlate = vehicles.find(
    (row) => plateParam && plateOf(row?.registrationNumber) === plateOf(plateParam),
  );
  const id = idParam || byPlate?._id || '';
  // Answered, or failed: before the first answer nothing is known about a plate.
  const settled = !loading && (data != null || Boolean(error));
  const translate =
    settled && view === VIEW.TRIPS && Boolean(plateParam) && (Boolean(byPlate) || !idParam);

  useEffect(() => {
    if (!translate) return;
    if (!id) onUnknownPlate(plateParam);
    setParams(withParams(params, { vehicle: '', ...(id ? { vehicleId: id } : {}) }), {
      replace: true,
    });
  }, [translate, id, plateParam, params, setParams, onUnknownPlate]);

  return {
    id,
    // The plate as the link spelled it still finds the visits of a truck the list does not have.
    plate: plateOf(byId?.registrationNumber) || (idParam ? '' : plateOf(plateParam)),
    vehicles,
    // True while the plate of a chosen id is still being looked up.
    resolving: Boolean(idParam) && !byId && !settled,
  };
}
