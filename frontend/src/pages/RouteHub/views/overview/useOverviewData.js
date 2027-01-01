import { useCallback, useEffect, useRef, useState } from 'react';
import RouteHubService from '../../../../services/RouteHubService';
import { OS_MAX_HOURS, OS_MIN_MIN, OS_THRESHOLD } from './overviewConstants.js';

const EMPTY = {
  hours: null,
  deviation: null,
  overspeed: null,
  profit: null,
  utilization: null,
  vehicles: [],
};

const isOpen = (event) => String(event.status || '').toUpperCase() === 'OPEN';

/** The open detours, and how many there are: null when the answer is not there. */
export function openDeviations(deviation) {
  const events = (deviation?.records || []).filter(isOpen);
  return { events, count: deviation ? (deviation.summary?.open ?? events.length) : null };
}

/**
 * The reads of the Overview. Each card stands on its own: one that fails is null
 * ("not known") and never blanks the page or reads as a zero.
 *
 * `hours` is the range of the numbers that are on screen, not of the button: while a
 * new range loads the old numbers stay, and they must not carry the new label.
 */
export default function useOverviewData(hours, setBadge) {
  const [loading, setLoading] = useState(true);
  // Skeletons only on the first load; a refresh keeps the numbers on screen.
  const [ready, setReady] = useState(false);
  const [data, setData] = useState(EMPTY);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    const now = Date.now();
    const range = (span) => ({
      from: new Date(now - span * 3600000).toISOString(),
      to: new Date(now).toISOString(),
    });
    const [deviation, overspeed, profit, utilization, vehicles] = await Promise.all([
      RouteHubService.getDeviationEvents({ status: 'OPEN', limit: 100 }).catch(() => null),
      RouteHubService.getFleetOverspeed({
        ...range(Math.min(hours, OS_MAX_HOURS)),
        speedKmh: OS_THRESHOLD,
        durationSec: OS_MIN_MIN * 60,
      }).catch(() => null),
      RouteHubService.getAutoTripRunningCost({ days: 30 }).catch(() => null),
      RouteHubService.getUtilization(range(hours)).catch(() => null),
      RouteHubService.getVehicles().catch(() => []),
    ]);
    // Another range was chosen meanwhile: its answer is the one to show.
    if (request !== latest.current) return;
    setData({ hours, deviation, overspeed, profit, utilization, vehicles: vehicles || [] });
    // A badge without a number is no badge: never a 0 for a failed read.
    setBadge('deviation', openDeviations(deviation).count);
    setBadge('overspeed', overspeed ? (overspeed.totals?.eventCount ?? 0) : null);
    setLoading(false);
    setReady(true);
  }, [hours, setBadge]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...data, loading, first: loading && !ready, load };
}
