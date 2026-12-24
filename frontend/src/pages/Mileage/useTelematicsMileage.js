import { useApi } from '@/hooks/useApi';
import { MileageApi } from './mileageApi';

/**
 * The fleet's telematics mileage for the hub's dates, backed by server-side
 * filtering, global sorting, pagination and full-scope summary aggregates.
 * Off unless the Telematics view is open.
 */
export default function useTelematicsMileage(
  range,
  { enabled, branchId, query = {}, refreshKey = 0 } = {},
) {
  const manufacturer = range.manufacturers || range.manufacturer || '';
  const queryKey = JSON.stringify([
    range.from,
    range.to,
    manufacturer,
    branchId,
    query.page ?? null,
    query.limit ?? null,
    query.sortBy ?? null,
    query.order ?? null,
    query.search ?? '',
    Boolean(query.chart),
    refreshKey,
  ]);
  return useApi(
    (signal) =>
      MileageApi.telematicsMileage(
        { ...range, manufacturer },
        signal,
        query.page != null
          ? {
              ...query,
              ...(refreshKey > 0 ? { fresh: true } : {}),
            }
          : {},
      ),
    [queryKey],
    {
      enabled,
      scopeKey: queryKey,
    },
  );
}
