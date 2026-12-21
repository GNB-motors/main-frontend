import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApi } from '../../hooks/useApi';
import TollsService from '../../services/TollsService';
import { tollDateParams } from '../Tolls/tollsDates';

/** Summary always covers the complete range; loading more only extends the trip list. */
export default function useTollPlazaDetail(placeId, range, vehicleId = null) {
  const { from: rangeFrom, to: rangeTo } = range;
  const scope = `${placeId}:${rangeFrom}:${rangeTo}:${vehicleId || 'all'}`;
  const params = useMemo(
    () => ({
      ...tollDateParams({ from: rangeFrom, to: rangeTo }),
      ...(vehicleId ? { vehicleId } : {}),
      limit: 10,
    }),
    [rangeFrom, rangeTo, vehicleId],
  );
  const first = useApi(
    (signal) => TollsService.getPlazaLedgerDetail(placeId, params, signal),
    [scope],
    { enabled: Boolean(placeId), scopeKey: scope, dedupeKey: `toll-detail:${scope}` },
  );
  const [more, setMore] = useState(null);
  const request = useRef(null);
  const currentScope = useRef(scope);
  currentScope.current = scope;
  useEffect(() => {
    request.current?.abort();
    request.current = null;
    setMore(null);
    return () => request.current?.abort();
  }, [scope, first.data]);
  const active = more?.scope === scope ? more : null;
  const data = placeId ? first.data : null;
  const nextCursor = active?.loaded ? active.nextCursor : data?.nextCursor;
  const trips = useMemo(
    () => [
      ...new Map(
        [...(data?.trips || []), ...(active?.rows || [])].map((row) => [row.key, row]),
      ).values(),
    ],
    [data, active],
  );
  const loadMore = useCallback(async () => {
    if (!nextCursor || request.current || first.loading) return;
    const controller = new AbortController();
    request.current = controller;
    setMore((previous) => ({
      ...(previous?.scope === scope ? previous : {}),
      scope,
      loading: true,
      error: null,
    }));
    try {
      const page = await TollsService.getPlazaLedgerDetail(
        placeId,
        { ...params, cursor: nextCursor },
        controller.signal,
      );
      if (controller.signal.aborted || currentScope.current !== scope) return;
      setMore((previous) => ({
        scope,
        rows: [...(previous?.rows || []), ...page.trips],
        nextCursor: page.nextCursor,
        loaded: true,
        loading: false,
        error: null,
      }));
    } catch (error) {
      if (!controller.signal.aborted && currentScope.current === scope)
        setMore((previous) => ({ ...previous, scope, loading: false, error }));
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [nextCursor, scope, first.loading, placeId, params]);
  return {
    ...first,
    data,
    trips,
    nextCursor,
    loadMore,
    moreLoading: Boolean(active?.loading),
    moreError: active?.error || null,
  };
}
