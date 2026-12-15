import { useApi } from '../../hooks/useApi';
import { fleetViewService } from '../../services/fleetViewService';
import whereNextGuess from './whereNextGuess';

/**
 * "likely to Dalmia Salbani · ETA 1:03 PM" for an open trip with no assigned
 * destination; `fallback` ("on the way") while it loads or when there is no
 * guess worth showing. The answer is shared with Live Tracking's panel through
 * the same cache key, and the server keeps its own per-truck cache.
 */
export default function WhereNextDestination({ registrationNumber, fallback, className }) {
  const reg = String(registrationNumber || '').toUpperCase();
  const { data } = useApi((signal) => fleetViewService.getWhereNext(reg, { signal }), [reg], {
    enabled: Boolean(reg),
    scopeKey: reg,
    cacheKey: `where-next:${reg}`,
    cacheMs: 5 * 60 * 1000,
  });
  const guess = whereNextGuess(data);
  return (
    <span className={className} title={guess?.title}>
      {guess?.text || fallback}
    </span>
  );
}
