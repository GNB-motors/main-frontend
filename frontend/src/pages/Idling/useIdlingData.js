import { useCallback, useEffect, useRef, useState } from 'react';
import IdlingConsoleService from '../IdlingConsole/IdlingConsoleService.js';
import { istWindow } from '../Intelligence/idlingWindow';

const emptyTotals = { hours: 0, excessRupees: null, spots: 0, trucks: 0, events: 0 };
const isCanceled = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';

/** Complete period and its coverage come from one backend valuation. */
export default function useIdlingData({ from, to, vehicle = '' }) {
  const [period, setPeriod] = useState(null);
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
      const result = await IdlingConsoleService.getPeriod(
        { ...range, ...(vehicle ? { registrationNumber: vehicle } : {}) },
        { signal },
      );
      if (signal.aborted) return;
      setPeriod(result);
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
    totals: period?.totals || emptyTotals,
    // Key-on time truck by truck, and which trucks can be measured at all.
    keyOn: period?.keyOn ?? null,
    measured: period?.measured ?? null,
    // The idle limit the server used: a stop at or over it is excess.
    limitMin: period?.meta?.idleThresholdMin ?? null,
    loading,
    error,
    truncated: false,
    reload: load,
  };
}
