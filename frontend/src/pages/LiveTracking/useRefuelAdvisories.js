import { useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import apiMemo from '../../utils/apiMemo';
import { RefuelAdvisoryService } from '../RefuelAdvisory/RefuelAdvisoryService';
import { refuelAdvisoryResponseSchema } from '../../schemas/refuelAdvisory.schema';

export default function useRefuelAdvisories(enabled) {
  const scope = apiMemo.currentScope();
  const result = useApi(
    (signal) =>
      RefuelAdvisoryService.getAdvisories({ limit: 500 }, signal).then((response) =>
        refuelAdvisoryResponseSchema.parse(response),
      ),
    [],
    {
      enabled,
      scopeKey: scope,
      cacheKey: 'refuel-advisories:500',
      cacheMs: 60_000,
      dedupeKey: 'refuel-advisories:500',
    },
  );
  const { refetch } = result;
  // One fleet read keeps every card current; never poll separately for each truck.
  useEffect(() => {
    if (!enabled) return undefined;
    let request;
    const timer = setInterval(() => {
      request?.abort();
      request = refetch();
    }, 60_000);
    return () => {
      clearInterval(timer);
      request?.abort();
    };
  }, [enabled, refetch]);
  return result;
}
