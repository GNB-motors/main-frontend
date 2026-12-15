import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useLiveData — REST-first, SSE-upgraded live data (OVERHAUL_MASTER_PLAN §A.5).
 *
 *   const { data, status, lastEventAt, connectionState, refresh } = useLiveData('positions', {
 *     initialFetch: () => LiveTrackingService.getPositions(),
 *     applyDiff: (current, changed) => mergeByKey(current, changed, 'registrationNumber'),
 *   });
 *
 * Contract:
 * - initialFetch runs once on mount and its result becomes the base dataset.
 * - The SSE client (lib/liveStream) is lazy-imported, so this hook adds nothing
 *   to the eager bundle; the stream chunk loads on first use.
 * - Streamed payloads for `eventType` are merged into the dataset via applyDiff
 *   (default: replace).
 * - On every successful (re)connect the REST fetch runs once more — an SSE gap
 *   may have dropped events while the socket was down.
 * - If the backend stream is not deployed yet, the hook silently stays
 *   REST-only: no error is surfaced and the page keeps its polling fallback.
 *
 * Feeding the freshness primitive: pass `lastEventAt` to PageShell's
 * `freshnessAt` prop (it renders cluster/FreshnessBadge) — the badge then
 * reflects the newest data the UI actually holds, whether it arrived by REST
 * poll or by push.
 */

/**
 * Merge streamed diff rows into the current dataset by a stable key. Rows whose
 * key is not present yet are appended (a diff may reference a vehicle the base
 * fetch missed).
 *
 * When the base has not landed yet there is nothing to merge into: a diff on
 * its own is a PARTIAL fleet, and half a fleet is worse than none. The base is
 * left alone and the caller refetches it instead.
 */
export function mergeByKey(current, changed, key) {
  if (!Array.isArray(current)) return current ?? null;
  if (!Array.isArray(changed)) return current;
  const index = new Map(current.map((row, i) => [row?.[key], i]));
  const next = current.slice();
  for (const row of changed) {
    const k = row?.[key];
    if (k === undefined) continue;
    if (index.has(k)) next[index.get(k)] = row;
    else {
      index.set(k, next.length);
      next.push(row);
    }
  }
  return next;
}

/**
 * The read that opens the page and the read the stream asks for on (re)connect
 * can land together: the socket opens while the first read is still in flight,
 * so the fleet was read twice for one paint. A read that finished moments ago
 * is still the truth — the resync is skipped and the stream owns freshness.
 */
export const RESYNC_MIN_GAP_MS = 2000;

export function useLiveData(
  eventType,
  {
    initialFetch,
    applyDiff,
    refreshOnEvent = false,
    enabled = true,
    resyncMinGapMs = RESYNC_MIN_GAP_MS,
  } = {},
) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [connectionState, setConnectionState] = useState('closed');
  const [lastEventAt, setLastEventAt] = useState(null);

  // Callers pass inline lambdas; keeping them in refs stops the subscription
  // effect from tearing down on every render.
  const fetchRef = useRef(initialFetch);
  const applyRef = useRef(applyDiff);
  fetchRef.current = initialFetch;
  applyRef.current = applyDiff;

  // The first load, the degraded poll and the reconnect resync can overlap; the
  // newest read wins and cancels the rest.
  const abortRef = useRef(null);
  // True once the base dataset has landed. A stream diff that arrives before
  // that is only a few trucks — merging it would show a partial fleet.
  const baseReadyRef = useRef(false);
  const refetchingRef = useRef(false);
  // When the last successful read landed, so a resync that would only repeat
  // it can be skipped.
  const lastReadAtRef = useRef(0);
  const readingRef = useRef(false);
  // The stream has been open before: every 'open' after the first one is a
  // reconnect, and a reconnect always gets its own read.
  const openedRef = useRef(false);
  // A reconnect that landed while a read was in flight: that read may have
  // started before the drop, so one more read is owed once it ends.
  const pendingResyncRef = useRef(false);
  // The read itself, so the queue above can start the next read without the
  // callback having to refer to itself.
  const runFetchRef = useRef(null);
  const runFetch = useCallback(async ({ initial = false } = {}) => {
    const fetcher = fetchRef.current;
    if (!fetcher) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    readingRef.current = true;
    if (initial) setStatus('loading');
    try {
      const rows = await fetcher(controller.signal);
      if (controller.signal.aborted) return;
      lastReadAtRef.current = Date.now();
      setData(rows);
      baseReadyRef.current = true;
      setError(null);
      setLastEventAt(new Date());
      setStatus('ready');
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err);
      // A failed refresh must not blank a previously good dataset.
      setStatus((prev) => (prev === 'ready' ? 'ready' : 'error'));
    } finally {
      if (abortRef.current === controller) {
        readingRef.current = false;
        // The read that was in flight when the socket came back is not the
        // resync: it may predate the drop. Read again now that it has ended.
        if (pendingResyncRef.current) {
          pendingResyncRef.current = false;
          runFetchRef.current?.();
        }
      }
    }
  }, []);
  runFetchRef.current = runFetch;

  useEffect(() => {
    if (!enabled || !fetchRef.current) return undefined;
    let cancelled = false;
    let unsubscribe = null;
    let unsubscribeState = null;

    runFetch({ initial: true });
    // A fresh subscription starts over: its first 'open' belongs to the read
    // that opened the page.
    openedRef.current = false;

    // Lazy-load the transport so the eager bundle never pays for it.
    import('../lib/liveStream')
      .then(({ getLiveStream }) => {
        if (cancelled) return;
        const stream = getLiveStream();
        unsubscribe = stream.subscribe(eventType, (payload) => {
          if (refreshOnEvent || !baseReadyRef.current) {
            // A notification may name source records rather than the grouped
            // dataset. Refetch those feeds, and any feed whose base is missing.
            if (!refetchingRef.current) {
              refetchingRef.current = true;
              Promise.resolve(runFetch()).finally(() => {
                refetchingRef.current = false;
              });
            }
            return;
          }
          setData((current) => (applyRef.current ? applyRef.current(current, payload) : payload));
          setLastEventAt(new Date());
          setStatus((prev) => (prev === 'loading' ? 'ready' : prev));
        });
        unsubscribeState = stream.onConnectionState((s) => {
          setConnectionState(s);
          // Resynchronise after any (re)connect — events may have been dropped
          // while the socket was down.
          if (s !== 'open') return;
          const first = !openedRef.current;
          openedRef.current = true;
          if (first) {
            // The read that opened the page is still the truth when it landed
            // moments ago: repeating it would read the fleet twice for one
            // paint.
            if (readingRef.current || Date.now() - lastReadAtRef.current < resyncMinGapMs) return;
            runFetch();
            return;
          }
          // A reconnect always resyncs, even when a read landed a moment ago:
          // that read may predate the drop, and what the socket missed is
          // only in the server's answer.
          if (readingRef.current) {
            // A read is in flight: it may predate the drop, so one more read
            // is owed once it ends.
            pendingResyncRef.current = true;
            return;
          }
          runFetch();
        });
        setConnectionState(stream.getState());
      })
      .catch(() => {
        // Transport chunk failed to load: stay REST-only, same as no stream.
      });

    return () => {
      cancelled = true;
      abortRef.current?.abort();
      if (unsubscribe) unsubscribe();
      if (unsubscribeState) unsubscribeState();
    };
  }, [enabled, eventType, refreshOnEvent, resyncMinGapMs, runFetch]);

  const refresh = useCallback(() => runFetch(), [runFetch]);

  return { data, status, error, connectionState, lastEventAt, refresh };
}

export default useLiveData;
