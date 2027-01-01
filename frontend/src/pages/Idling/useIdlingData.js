import { useCallback, useEffect, useRef, useState } from 'react';
import IdlingConsoleService from '../IdlingConsole/IdlingConsoleService.js';
import { filterIdleEvents } from '../Intelligence/idlingDriverFilter';
import { istWindow } from '../Intelligence/idlingWindow';

const emptyTotals = { hours: 0, excessRupees: null, spots: 0, trucks: 0, events: 0 };
const isCanceled = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';

/** Complete period and its coverage come from one backend valuation. */
export default function useIdlingData({ from, to, vehicle = '' }) {
  const [period, setPeriod] = useState(null);
  const [live, setLive] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const controllerRef = useRef(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;
    setLoading(true);
    setError(null);
    setPeriod(null);
    try {
      const range = istWindow(from, to);
      const [result, liveRows] = await Promise.all([
        IdlingConsoleService.getPeriod(
          { ...range, ...(vehicle ? { registrationNumber: vehicle } : {}) },
          { signal },
        ),
        IdlingConsoleService.getLive({ signal }).catch((err) => {
          if (isCanceled(err)) throw err;
          return [];
        }),
      ]);
      if (signal.aborted) return;
      setPeriod(result);
      setLive(filterIdleEvents(liveRows, { vehicle }));
    } catch (err) {
      if (!isCanceled(err)) setError(err);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [from, to, vehicle]);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return {
    history: period?.data || [],
    spots: period?.spots || [],
    totals: { ...(period?.totals || emptyTotals), liveCount: live.length },
    // The idle limit the server used: a stop at or over it is excess.
    limitMin: period?.meta?.idleThresholdMin ?? null,
    live,
    loading,
    error,
    truncated: false,
    reload: load,
  };
}
