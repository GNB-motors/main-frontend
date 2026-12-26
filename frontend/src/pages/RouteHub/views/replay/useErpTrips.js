import { useApi } from '../../../../hooks/useApi';
import { getErrorStatus } from '../../../../errors/errorMessages';
import RouteHubService from '../../../../services/RouteHubService';

const NONE = [];

/**
 * The booked ERP trips of the selected vehicle, for the replay's trip picker.
 *
 * A 404 means the company does not use the ERP module: there is nothing to
 * pick and nothing is broken. Any other failure is reported, because "the
 * trips could not be loaded" is not "this vehicle has no trips".
 */
export default function useErpTrips(vehicleId) {
  const { data, error, refetch } = useApi(
    (signal) =>
      RouteHubService.getTripsForVehicle(vehicleId, signal).catch((err) => {
        if (getErrorStatus(err) === 404) return NONE;
        throw err;
      }),
    [vehicleId],
    { enabled: Boolean(vehicleId), scopeKey: vehicleId },
  );
  return {
    erpTrips: !error && Array.isArray(data) ? data : NONE,
    erpTripsError: error,
    retryErpTrips: refetch,
  };
}
