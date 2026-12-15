import { useEffect } from 'react';
import { useLiveData } from './useLiveData';
import { ownerAlertsFeed } from '../pages/OwnerAlerts/ownerAlertsStore';

/**
 * The unacknowledged alerts of the last day (the feed's page cap is 100).
 *
 * The read is the shared one: the bell wants the same feed, so both get the
 * same answer instead of asking the server twice.
 */
export async function loadOpenAlerts(signal, now = Date.now()) {
  try {
    const data = await ownerAlertsFeed.load({ now, signal });
    return Array.isArray(data?.records) ? data.records : [];
  } catch (error) {
    if (error?.code === 'ERR_CANCELED') throw error;
    return [];
  }
}

/**
 * useLiveAlerts — the alerts of the last day, straight off the live stream.
 *
 * The stream sends the recent window, so the list is merged by id and the
 * badge on each truck counts only what nobody has acknowledged.
 */
export function useLiveAlerts({ enabled = true } = {}) {
  const { data, status, error, lastEventAt, refresh } = useLiveData('alerts', {
    enabled,
    // The stream only sends alerts newer than its cursor, so the open alerts of
    // the last day are read once on load; a user the feed refuses (role or
    // flag) simply starts with none, and the stream still adds new ones.
    initialFetch: (signal) => loadOpenAlerts(signal),
    // Stream rows identify source records; reread the grouped items instead of mixing IDs.
    refreshOnEvent: true,
  });

  useEffect(() => {
    if (!enabled) return undefined;
    window.addEventListener('alert-inbox:updated', refresh);
    return () => window.removeEventListener('alert-inbox:updated', refresh);
  }, [enabled, refresh]);

  return {
    alerts: data ?? [],
    isLoading: status === 'loading',
    error,
    lastEventAt,
    refresh,
  };
}

export default useLiveAlerts;
