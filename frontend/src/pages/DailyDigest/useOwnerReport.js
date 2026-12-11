import useApi from '../../hooks/useApi';
import { fleetViewService } from '../../services/fleetViewService';

/**
 * The morning brief (₹ leaks) and the eight-section owner report for one day.
 * `fresh()` is read as each request is built: true only while Refresh runs.
 * `cacheMs` > 0 answers a revisit inside that window from this tab's memory
 * (both reads, open queues included); Refresh always asks the server.
 */
export default function useOwnerReport(day, fresh = () => undefined, cacheMs = 0, trucks = null) {
  // A truck pick is a different answer: its own request and its own memory.
  const pick = trucks && trucks.length ? trucks.join(',') : '';
  const scope = pick ? `${day}|${pick}` : day;
  const brief$ = useApi(
    (signal) => fleetViewService.getMorningBrief({ date: day, fresh: fresh(), signal, trucks }),
    [day, pick],
    { scopeKey: scope, cacheKey: `morningBrief:${scope}`, cacheMs },
  );
  const report$ = useApi(
    (signal) => fleetViewService.getOwnerReport({ day, fresh: fresh(), signal, trucks }),
    [day, pick],
    { scopeKey: scope, cacheKey: `ownerReport:${scope}`, cacheMs },
  );
  return { brief$, report$ };
}
