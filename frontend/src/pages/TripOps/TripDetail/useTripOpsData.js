import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';

/** At most this many pack-status reads per page view (a trip carries a handful of loads). */
const MAX_PACK_READS = 10;

/**
 * The trip's operations data the header and several tabs share: its loads
 * ([4]), the P&L ([34]) and each load's document-pack status ([32]). Each read
 * runs only when its feature is on, is scoped to this trip key, and fails on
 * its own: a P&L that cannot load never hides the loads.
 */
export default function useTripOpsData(tripKey, { loadsOn, costsOn }) {
  const loads = useApi((signal) => TripOpsService.tripLoads(tripKey, signal), [tripKey, loadsOn], {
    enabled: Boolean(tripKey) && loadsOn,
    scopeKey: `ops-loads:${tripKey}`,
  });
  const pnl = useApi((signal) => TripOpsService.tripPnl(tripKey, signal), [tripKey, costsOn], {
    enabled: Boolean(tripKey) && costsOn,
    scopeKey: `ops-pnl:${tripKey}`,
  });
  const loadIds = (loads.data?.loads || []).map((l) => l._id).slice(0, MAX_PACK_READS);
  const idsKey = loadIds.join(',');
  const packs = useApi(
    async (signal) => {
      const rows = await Promise.all(
        loadIds.map((id) =>
          TripOpsService.packStatus(id, signal).then(
            (status) => [id, status],
            (error) => [id, { error }],
          ),
        ),
      );
      return Object.fromEntries(rows);
    },
    [idsKey],
    { enabled: loadsOn && loadIds.length > 0, scopeKey: `ops-packs:${tripKey}:${idsKey}` },
  );
  return { loads, pnl, packs };
}
