import { useApi } from '../../hooks/useApi';
import useManufacturerFilter from '../../hooks/useManufacturerFilter';
import { MileageApi } from './mileageApi';
import { makeScope } from './makeScope';

/** The fleet's trucks and makes, and the makes this page is narrowed to. */
export default function useMileageMakes({ enabled, branchId }) {
  const { manufacturer: requested, setManufacturer } = useManufacturerFilter();
  const fleet = useApi((signal) => MileageApi.vehicles(signal), [branchId], {
    enabled,
    scopeKey: branchId,
  });
  const vehicles = Array.isArray(fleet.data) ? fleet.data : null;
  const { makes, manufacturer } = makeScope(vehicles, requested);
  const failed = Boolean(fleet.error);

  return {
    vehicles: vehicles || [],
    makes,
    manufacturer,
    setManufacturer,
    loading: fleet.loading,
    failed,
    refetch: fleet.refetch,
    // Nothing to choose with one make; a failed list still needs its retry.
    choosable: makes.length > 1 || failed,
  };
}
