import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';

/**
 * Every location's GST settings (GET /api/branches/:id/gst), as a Map by
 * branch id. One read per location, in parallel; a location whose read fails
 * is listed in `failed` and left out rather than shown as "no GST".
 */
export default function useBranchGstSettings(branches, { enabled = true } = {}) {
  const ids = branches.map((b) => String(b._id));
  const key = ids.join(',');
  return useApi(
    async (signal) => {
      const results = await Promise.allSettled(
        ids.map((id) => TripOpsService.branchGst(id, signal)),
      );
      const byId = new Map();
      const failed = [];
      results.forEach((result, i) => {
        if (result.status === 'fulfilled') byId.set(ids[i], result.value || {});
        else failed.push(ids[i]);
      });
      if (ids.length && failed.length === ids.length) throw results[0].reason;
      return { byId, failed };
    },
    [key],
    { enabled: enabled && ids.length > 0, scopeKey: `branch-gst-all:${key}` },
  );
}
