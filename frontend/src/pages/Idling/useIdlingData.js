import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import IdlingConsoleService from '../IdlingConsole/IdlingConsoleService.js';
import { filterIdleEvents } from '../Intelligence/idlingDriverFilter';
import { istWindow } from '../Intelligence/idlingWindow';
import {
  clusterIdleEvents,
  idleHistoryTotals,
  liveIdleTotals,
} from '../PlaceHub/model/idleSpots.js';

const IDLE_PAGE_SIZE = 100;
const MAX_IDLE_PAGES = 5;

const isCanceled = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';
// The idling-console endpoints are dark-launched; a 404 means the flag is off
// for this org, which is an empty page, not an error.
const isFlagOff = (error) => error?.response?.status === 404 || error?.status === 404;

/**
 * One source of idling data for the page and its spot detail: the closed
 * segments for the window (clustered into spots) and the open segments for the
 * "idling right now" strip, both filtered by the chosen vehicle.
 *
 * The idling-console endpoints are dark-launched behind a flag — a 404 means
 * "not on for this org", which is a calm empty state, not an error.
 */
export default function useIdlingData({ from, to, vehicle = '' }) {
  const [history, setHistory] = useState([]);
  const [live, setLive] = useState([]);
  const [truncated, setTruncated] = useState(false);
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

    const range = istWindow(from, to);
    try {
      const [liveRes, historyPages] = await Promise.all([
        IdlingConsoleService.getLive({ signal }).catch((err) => {
          if (isCanceled(err)) throw err;
          return [];
        }),
        (async () => {
          let rows = [];
          let wasTruncated = false;
          try {
            for (let page = 1; page <= MAX_IDLE_PAGES; page++) {
              const res = await IdlingConsoleService.getHistory(
                { from: range.from, to: range.to, page, limit: IDLE_PAGE_SIZE },
                { signal },
              );
              rows = rows.concat(res.data || []);
              const totalPages = res.meta?.totalPages || 1;
              if (page >= totalPages) break;
              if (page === MAX_IDLE_PAGES && totalPages > MAX_IDLE_PAGES) wasTruncated = true;
            }
          } catch (err) {
            if (isCanceled(err) || isFlagOff(err)) {
              if (isCanceled(err)) throw err;
            } else {
              throw err;
            }
          }
          return { rows, wasTruncated };
        })(),
      ]);

      if (signal.aborted) return;
      setLive(liveRes || []);
      setHistory(historyPages.rows || []);
      setTruncated(historyPages.wasTruncated);
      setLoading(false);
    } catch (err) {
      if (isCanceled(err)) return;
      setError(err);
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  const filteredHistory = useMemo(
    () => filterIdleEvents(history, { vehicle }),
    [history, vehicle],
  );
  const filteredLive = useMemo(() => filterIdleEvents(live, { vehicle }), [live, vehicle]);
  const spots = useMemo(() => clusterIdleEvents(filteredHistory), [filteredHistory]);

  const totals = useMemo(() => {
    const h = idleHistoryTotals(filteredHistory);
    const trucks = new Set(
      filteredHistory.map((e) => e.registrationNumber).filter(Boolean),
    );
    return {
      hours: h.hours,
      excessRupees: h.excessRupees,
      rupees: h.rupees,
      spots: spots.length,
      trucks: trucks.size,
      events: filteredHistory.length,
      liveCount: liveIdleTotals(filteredLive).count,
    };
  }, [filteredHistory, filteredLive, spots]);

  return {
    history: filteredHistory,
    live: filteredLive,
    spots,
    totals,
    loading,
    error,
    truncated,
    reload: load,
  };
}
