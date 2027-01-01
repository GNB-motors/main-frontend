import { useLivePositions } from '../../hooks/useLivePositions';
import useFleetVehicles from '../LiveTracking/useFleetVehicles.js';

const NO_META = {};

/**
 * Trucks that stand with the engine or key on right now. Counted by the list
 * this number opens (/live-tracking?status=idling): the same live rows, the
 * same status, the same clock, so the two cannot differ.
 *
 * null while the live rows are not known: no count is claimed then.
 */
export default function useIdlingNow() {
  const { positions, isLoading } = useLivePositions();
  const { fleetCounts } = useFleetVehicles({
    rawPositions: positions,
    vehiclesMeta: NO_META,
    filter: 'all',
    searchQuery: '',
    selectedId: null,
  });
  return isLoading && !positions.length ? null : (fleetCounts?.idling ?? null);
}
