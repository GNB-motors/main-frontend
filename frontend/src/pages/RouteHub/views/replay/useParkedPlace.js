import { useApi } from '../../../../hooks/useApi';
import { fleetViewService } from '../../../../services/fleetViewService';
import { isNoMovement } from './replayMovement';

/**
 * The name of the place a parked truck stood at, or null. The trail carries
 * only coordinates; the track of the same hours already names its stops. Asked
 * for parked trucks only, and a failure just leaves the name out.
 */
export default function useParkedPlace(registrationNumber, trip) {
  const parked = isNoMovement(trip) && trip.fixes.length > 1;
  const from = parked ? trip.fixes[0].at.toISOString() : null;
  const to = parked ? trip.fixes[trip.fixes.length - 1].at.toISOString() : null;
  const { data } = useApi(
    (signal) => fleetViewService.getVehicleTrack(registrationNumber, { from, to, signal }),
    [registrationNumber, from, to],
    { enabled: parked, scopeKey: `${registrationNumber}:${from}:${to}` },
  );
  if (!parked) return null;
  return data?.stops?.find((stop) => stop.place?.name)?.place.name ?? null;
}
