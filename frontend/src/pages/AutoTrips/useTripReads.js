import { useRef } from 'react';
import { useApi } from '../../hooks/useApi';
import TripPlanService from '../../services/TripPlanService';
import { fleetViewService } from '../../services/fleetViewService';
import { listTripsWithCounts, resolveTabCounts } from './tripCounts';
import { actualTripCount } from './tripListModel';
import { rangeToParams } from './tripRange';

export const PAGE_SIZE = 50;
/** How many of the latest trips the KPI strip and the banner measure. */
const SAMPLE_SIZE = 100;

/** One read of the trips API, remembered by exactly what it asked for. */
function useTripList(params, enabled = true) {
  const key = JSON.stringify(params);
  return useApi((signal) => listTripsWithCounts(params, { signal }), [key], {
    enabled,
    scopeKey: key,
  });
}

/**
 * Everything the Trips page reads: the list of the open view, the counts, and
 * the small reads behind the tiles and the banner, which follow the period and
 * the truck only.
 */
export default function useTripReads({ range, vehicleId, filters, search, sort, page, planned }) {
  const period = { ...(vehicleId ? { vehicleId } : {}), ...rangeToParams(range) };
  const { status, leg, sapVerdict, dropSiteId } = filters;

  const list = useTripList({
    page: planned ? 1 : page,
    limit: planned ? 1 : PAGE_SIZE,
    ...(status && !planned ? { status: status === 'COMPLETE' ? 'DELIVERED' : status } : {}),
    ...(leg && !planned ? { leg } : {}),
    ...(sapVerdict ? { sapVerdict } : {}),
    ...(dropSiteId ? { dropSiteId } : {}),
    ...(search ? { search } : {}),
    ...(sort ?? {}),
    ...period,
  });

  // The counts come with the list itself (`?withCounts=1`). While the next
  // filter is loading the last ones stay, so they do not blank; once it has
  // settled without counts nothing is carried over: the counts of the previous
  // filter are not this filter's counts.
  const countsRef = useRef(null);
  if (list.data?.tabCounts) countsRef.current = list.data.tabCounts;
  const listCounts = list.data?.tabCounts ?? (list.loading ? countsRef.current : null);

  const planParams = {
    page: planned ? page : 1,
    limit: planned ? PAGE_SIZE : 1,
    status: 'PLANNED',
    ...period,
  };
  const planKey = JSON.stringify(planParams);
  // In the Planned view this is the list; elsewhere it carries the count.
  const plans = useApi((signal) => TripPlanService.list(planParams, { signal }), [planKey], {
    scopeKey: planKey,
  });

  const today = useTripList(
    {
      page: 1,
      limit: 1,
      ...(vehicleId ? { vehicleId } : {}),
      ...rangeToParams({ range: 'today' }),
    },
    range.range !== 'today',
  );
  const delivered = useTripList({ page: 1, limit: SAMPLE_SIZE, status: 'DELIVERED', ...period });
  const waiting = useTripList({ page: 1, limit: SAMPLE_SIZE, status: 'NEEDS_REVIEW', ...period });
  const periodKey = JSON.stringify(period);
  const questions = useApi(
    (signal) => fleetViewService.getPlaceQuestions({ ...period, signal, limit: 200 }),
    [periodKey],
    { scopeKey: `questions:${periodKey}` },
  );

  // What nobody answered is unknown ('—'), never a zero.
  const counts = resolveTabCounts({
    listCounts,
    deliveredTotal: delivered.data?.total,
    waitingTotal: waiting.data?.total,
    waitingCounts: waiting.data?.tabCounts,
  });
  const todayCounts = today.data?.tabCounts;

  return {
    list,
    plans,
    delivered,
    waiting,
    questions,
    counts,
    plannedCount: plans.data?.total ?? null,
    todayCount: todayCounts ? actualTripCount(todayCounts) : null,
    period,
    periodKey,
    retry: () => {
      list.refetch();
      [delivered, waiting, today, questions].forEach((read) => {
        if (read.error && !read.loading) read.refetch();
      });
    },
  };
}
