import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { useDeferredValue, useReducer, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import RouteHubService from '../../../services/RouteHubService';
import { useApi } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import Ico from '../routeHubIcons.jsx';
import { KpiRow, RefreshButton } from '../routeHubShared.jsx';
import { downloadCsv, fmtDT, inr } from '../routeHubFormat';
import {
  backAt,
  costBasisLabel,
  costKnown,
  dayRange,
  groupByTrip,
  leftAt,
  legLabel,
  minutesOff,
  tripLabel,
} from './deviation/deviationRules.js';
import DeviationFilterBar from './deviation/DeviationFilterBar.jsx';
import DeviationFeed from './deviation/DeviationFeed.jsx';
import DeviationDetail from './deviation/DeviationDetail.jsx';
import './deviation/deviation.css';

const PAGE_SIZE = 100;
function filtersReducer(state, action) {
  if (action.type === 'set') {
    // Any filter change starts again from the first page.
    return {
      ...state,
      [action.field]: action.value,
      page: action.field === 'page' ? action.value : 1,
    };
  }
  return state;
}

/** The selected detour lives in the URL (?d=), so a refresh or a shared link opens the same one. */
function useSelectedDetour() {
  const [params, setParams] = useSearchParams();
  const picked = params.get('d') || null;
  const select = (id) => {
    if ((id || null) === picked) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set('d', id);
        else next.delete('d');
        return next;
      },
      { replace: true },
    );
  };
  return [picked, select];
}

/**
 * `scope` is the truck, driver and period of a page that has its own filters (Intelligence): the view
 * follows them and hides its own dates, so two sets can never disagree.
 */
export default function DeviationView({ params, scope = null, toast, setBadge }) {
  const [filters, dispatch] = useReducer(filtersReducer, {
    q: params.get('q') || '',
    // A link can open the view on a day (the digest's "Off-route trips").
    from: /^\d{4}-\d{2}-\d{2}$/.test(params.get('from') || '') ? params.get('from') : '',
    to: /^\d{4}-\d{2}-\d{2}$/.test(params.get('to') || '') ? params.get('to') : '',
    status: ['OPEN', 'REVIEWED'].includes(params.get('status')) ? params.get('status') : 'all',
    leg: 'all',
    page: 1,
  });
  const [picked, select] = useSelectedDetour();
  const [openedWith] = useState(picked);
  const setFilter = (action) => {
    // A new filter is a new list; the old pick may not be in it.
    if (action.field !== 'page') select(null);
    dispatch(action);
  };
  const from = scope?.from ?? filters.from;
  const to = scope?.to ?? filters.to;
  const q = useDeferredValue(filters.q.trim());
  const unfiltered =
    !scope && !from && !to && filters.status === 'all' && filters.leg === 'all' && !q;
  const listScope = JSON.stringify([
    q,
    scope?.vehicle,
    scope?.driver,
    from,
    to,
    filters.status,
    filters.leg,
    filters.page,
  ]);

  const list = useApi(
    (signal) =>
      RouteHubService.getDeviationEvents(
        {
          q: q || undefined,
          ...(scope?.vehicle ? { vehicle: scope.vehicle } : {}),
          ...(scope?.driver ? { driver: scope.driver } : {}),
          ...dayRange(from, to),
          status: filters.status === 'all' ? undefined : filters.status,
          leg: filters.leg === 'all' ? undefined : filters.leg,
          page: filters.page,
          limit: PAGE_SIZE,
        },
        signal,
      ).then((data) => {
        if (unfiltered && !signal.aborted)
          setBadge('deviation', data.summary?.open ?? data.openCount ?? 0);
        return data;
      }),
    [listScope],
    { scopeKey: listScope },
  );

  const summary = list.data?.summary || null;
  const rows = list.data?.records || [];
  const hasOpenCost =
    summary?.openCostCount != null ? summary.openCostCount > 0 : summary?.openCostInr > 0;
  const groups = groupByTrip(rows);
  // An explicit event must never fall back to another row on this page. The one exception: the page
  // around the view changed its truck or period and the pick it kept in the URL is not in there.
  const leftOut =
    scope && picked === openedWith && list.data && !rows.some((d) => d._id === picked);
  const selectedId = (leftOut ? null : picked) || rows[0]?._id || null;

  const detail = useApi(
    (signal) => RouteHubService.getDeviationEvent(selectedId, signal),
    [selectedId],
    {
      enabled: Boolean(selectedId),
      scopeKey: selectedId,
    },
  );

  const selected =
    detail.data?.event?._id === selectedId
      ? detail.data.event
      : rows.find((d) => d._id === selectedId) || null;
  const tripId = selected?.trip?.autoTripId;
  // The trip's own dates: without them the feed answers for the last 30 days only.
  const span = detail.data?.event?._id === selectedId ? detail.data.track : null;
  const tripEvents = useApi(
    (signal) =>
      RouteHubService.getDeviationEvents(
        { autoTripId: tripId, from: span.from, to: span.to, limit: 100 },
        signal,
      ),
    [tripId, span?.from, span?.to],
    { enabled: Boolean(tripId && span), scopeKey: tripId },
  );
  const siblings = tripId ? tripEvents.data?.records || [] : [];
  const reviewReady = Boolean(
    selectedId && detail.data?.event?._id === selectedId && !detail.error && !detail.loading,
  );

  const review = useMutation((payload, { signal }) =>
    RouteHubService.reviewDeviationEvent(payload, { signal }),
  );

  const onReview = async (body) => {
    if (!reviewReady) return;
    try {
      await review.mutate({ ...body, id: selectedId });
      toast(
        body.status === 'OPEN'
          ? `${selected.registrationNumber} reopened`
          : `${selected.registrationNumber} marked reviewed`,
      );
      list.refetch();
      detail.refetch();
    } catch (e) {
      toast(e?.response?.data?.message || 'Could not update the deviation');
    }
  };

  const first = list.loading && !list.data;
  const kpis = [
    {
      ic: 'alert',
      l: 'Open — please review',
      v: summary?.open ?? 0,
      s: 'detours nobody has looked at yet',
      c: 'var(--tone-warn)',
      tint: 'var(--tone-warn-tint)',
      vc: 'var(--tone-warn)',
    },
    {
      ic: 'split',
      l: 'Detours',
      v: summary?.total ?? 0,
      s: !summary
        ? 'in this period'
        : summary.trips
          ? `on ${summary.trips} trip${summary.trips === 1 ? '' : 's'}`
          : 'none on a recorded trip',
      c: 'var(--tone-info)',
      tint: 'var(--tone-info-tint)',
    },
    {
      ic: 'truck',
      l: 'While loaded',
      v: summary?.byLeg?.LADEN ?? 0,
      s: 'detours with goods on board',
      c: 'var(--tone-bad)',
      tint: 'var(--tone-bad-tint)',
    },
    {
      ic: 'rupee',
      l: 'Est. detour cost',
      v: hasOpenCost && summary?.openCostInr != null ? inr(summary.openCostInr) : '—',
      s:
        !hasOpenCost || summary?.openCostInr == null
          ? 'detour cost not estimated yet'
          : summary.openCostCount != null && summary.openCostCount < summary.open
            ? `estimated fuel and wear · ${summary.openCostCount} of ${summary.open} open detours priced`
            : 'estimated fuel and wear · open only',
      c: 'var(--tone-bad)',
      tint: 'var(--tone-bad-tint)',
      vc: hasOpenCost && summary?.openCostInr != null ? 'var(--tone-bad)' : 'var(--rd-ink-3)',
    },
  ];

  const exportCsv = () => {
    const out = [
      [
        'vehicle',
        'trip',
        'leg',
        'left_usual_route',
        'back_on_route',
        'minutes',
        'max_off_km',
        'extra_km',
        'est_cost_inr',
        'cost_basis',
        'status',
        'review_reason',
      ],
    ].concat(
      rows.map((d) => [
        d.registrationNumber,
        tripLabel(d.trip) || d.corridorLabel || '',
        legLabel(d.trip),
        leftAt(d) ? fmtDT(new Date(leftAt(d))) : '',
        backAt(d) ? fmtDT(new Date(backAt(d))) : '',
        minutesOff(leftAt(d), backAt(d)) ?? '',
        d.maxOffKm,
        d.extraKmEstimate,
        d.estimatedExtraCostInr,
        costKnown(d) ? costBasisLabel(d) : '',
        d.status,
        d.reviewReason || '',
      ]),
    );
    downloadCsv('route-deviation', out);
    toast(`${out.length - 1} rows exported`);
  };

  const totalPages = list.data?.totalPages || 0;
  const pager =
    totalPages > 1 ? (
      <div className="dev-pager">
        <button
          type="button"
          className="btn btn--sm"
          disabled={filters.page <= 1 || list.loading}
          onClick={() => dispatch({ type: 'set', field: 'page', value: filters.page - 1 })}
        >
          <Ico n="arrowL" s={12} />
          Newer
        </button>
        <span className="muted">
          Page {filters.page} of {totalPages} · {summary?.total ?? 0} detours
        </span>
        <button
          type="button"
          className="btn btn--sm"
          disabled={filters.page >= totalPages || list.loading}
          onClick={() => dispatch({ type: 'set', field: 'page', value: filters.page + 1 })}
        >
          Older
          <Ico n="arrowR" s={12} />
        </button>
      </div>
    ) : null;

  // Under the list, and under the chart too: picking a bar shows its route and review.
  const detailCard = (
    <DeviationDetail
      row={
        selected ||
        (selectedId
          ? {
              _id: selectedId,
              registrationNumber: detail.error
                ? 'Requested deviation unavailable'
                : 'Loading requested deviation…',
            }
          : null)
      }
      detail={detail.data}
      loading={detail.loading}
      error={detail.error}
      siblings={siblings}
      onSelect={select}
      onReview={onReview}
      reviewBusy={review.loading || !reviewReady}
    />
  );

  return (
    <section className="view">
      <div className="phead">
        <div className="t">
          <h2>
            Route deviation{' '}
            {summary?.open ? <span className="count-pill">{summary.open}</span> : null}
          </h2>
          <p>
            Trucks that left the route they usually take between two places, shown on the trip they
            happened on. Costs are estimates; a flag means “please look”, not a verdict.
          </p>
        </div>
        <div className="tools">
          <RefreshButton onClick={list.refetch} busy={list.loading} />
          <button type="button" className="btn" onClick={exportCsv} disabled={!rows.length}>
            <Ico n="download" />
            Export
          </button>
        </div>
      </div>

      <KpiRow items={kpis} loading={first} />

      <DeviationFilterBar
        filters={filters}
        dispatch={setFilter}
        scoped={Boolean(scope)}
        legCounts={filters.leg === 'all' && summary ? { all: summary.total, ...summary.byLeg } : {}}
      />

      <OperationalView
        loading={first}
        error={list.error}
        onRetry={list.refetch}
        chartFooter={
          <>
            {pager}
            {detailCard}
          </>
        }
        charts={() => [
          {
            title: 'Estimated extra distance by detour',
            unit: 'km',
            positiveTone: 'watch',
            note: 'Detours on the current page. Select one to see its route and review details.',
            points: rows.map((row) => ({
              id: row._id,
              label: `${row.registrationNumber || 'Truck'} · ${tripLabel(row.trip) || row.corridorLabel || legLabel(row.trip)}`,
              value: row.extraKmEstimate,
              details: [
                ['Estimated fuel and wear', row.estimatedExtraCostInr, '₹'],
                ['Time away', minutesOff(leftAt(row), backAt(row)), 'min'],
              ],
              onSelect: () => select(row._id),
            })),
          },
        ]}
      >
        <div className="dev-split">
          <div className="split">
            <DeviationFeed
              selectedNotJudged={Boolean(
                detail.data &&
                !(
                  detail.data.roadEngine?.usualRoute?.length > 1 ||
                  detail.data.usualRoute?.length > 1 ||
                  detail.data.corridor?.line?.length > 1
                ),
              )}
              groups={groups}
              selId={selectedId}
              onSelect={select}
              first={first}
              error={list.error ? list.error?.message || 'Could not load deviation events.' : null}
              pager={pager}
            />
            {detailCard}
          </div>
        </div>
      </OperationalView>
    </section>
  );
}
