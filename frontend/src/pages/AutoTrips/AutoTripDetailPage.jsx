import { useCallback, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useApi } from '../../hooks/useApi';
import { useMutation } from '../../hooks/useMutation';
import { tripOpsOn } from '../TripOps/shared/tripOpsAccess';
import AutoTripService from '../../services/AutoTripService';
import RoadService from '../../services/RoadService';
import { getWhereNext } from '../../services/fleetViewService.js';
import { getUserRole } from '../../utils/session.js';
import RouteHubService from '../../services/RouteHubService';
import { deviationWindow } from './tripDeviations';
import TripStatusNotes from './TripStatusNotes';
import TripBackButton from './TripBackButton';
import { destinationOf } from './tripListModel';
import { answerPlaceHref, inWindow } from './autoTripPlaces';
import { timelinePlan, timelineTrip } from './timelineModel';
import { withTollPasses } from './tripTolls';
import { withFuelIncidents } from './tripFuelIncidents';
import { fmtDayTime, notReachedYet } from './autoTripFormat';
import OpsTabs from '../TripOps/shared/OpsTabs';
import useUrlTab from '../TripOps/shared/useUrlTab';
import TripHeaderCard from '../TripOps/TripDetail/TripHeaderCard';
import TripDetailSkeleton from '../TripOps/TripDetail/TripDetailSkeleton';
import TripOverviewPanel from '../TripOps/TripDetail/TripOverviewPanel';
import LoadsPanel from '../TripOps/TripDetail/LoadsPanel';
import PapersPanel from '../TripOps/TripDetail/PapersPanel';
import PartiesPanel from '../TripOps/TripDetail/PartiesPanel';
import CostsPanel from '../TripOps/TripDetail/CostsPanel';
import useTripOpsData from '../TripOps/TripDetail/useTripOpsData';
import { tripOpsNotices, tripOpsSummary } from '../TripOps/TripDetail/tripOpsSummary';
import { opsTiles } from '../TripOps/TripDetail/opsTiles';
import './AutoTrips.css';
import './TripsWorkspace.css';
import './TripsRedesign.css';
import '../TripOps/TripDetail/tripDetail.css';

/** Confirm, dismiss and drop fixes are owner/manager actions on the server. */
const CAN_EDIT = ['OWNER', 'MANAGER', 'SUPER_ADMIN'];

const REVIEW_SAVED = {
  FALSE: 'Marked as a false alarm · left out of the totals',
  CONFIRMED: 'Marked as a real drop',
  WITHDRAWN: 'Answer taken back · the drop is open again',
};

function Shell({ children }) {
  return (
    <div className="atx-page atx-page--detail">
      <div className="atx-wrap">
        <TripBackButton />
        {children}
      </div>
    </div>
  );
}

/**
 * Trip details, laid out like Vehicle details (handoff 2026-11-29 §3.2): an
 * entity header card with the trip's KPI strip, then tabs. Overview is the
 * trip as measured (map, timeline, fuel, SAP, deviations). Loads, Papers,
 * Parties & gate and Costs & P&L appear when the org has trip loads / trip
 * costs switched on; every /api/ops/v1 call addresses the trip by its key.
 */
export default function AutoTripDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const autoPlay = searchParams.get('play') === '1';
  const focusDeviation = searchParams.get('deviation');
  // The oil report's THEFT cell links to one fuel drop: /auto-trips/:id?incident=<key>.
  const focusIncident = searchParams.get('incident');
  const replayRef = useRef(null);
  const [replayScope, setReplayScope] = useState('DELIVERY');
  const role = getUserRole();
  const canEdit = CAN_EDIT.includes(role);
  // Trip Operations follows trip access: these parts show to anyone on a trip page.
  const loadsOn = tripOpsOn('tripLoads');
  const costsOn = tripOpsOn('tripCosts');
  const gstOn = tripOpsOn('gstIntegration');

  // The trip itself, scoped to this trip: when the route changes to another
  // one, the last trip's numbers go with it and never stand in for the new.
  const {
    data: trip,
    loading,
    error,
    refetch,
  } = useApi((signal) => AutoTripService.get(id, { signal }), [id], { scopeKey: `trip:${id}` });
  const {
    data: track,
    loading: trackLoading,
    error: trackError,
    refetch: refetchTrack,
  } = useApi(
    (signal) =>
      AutoTripService.track(id, {
        signal,
        ...(replayScope === 'JOURNEY' ? { scope: replayScope } : {}),
      }),
    [id, replayScope],
    { scopeKey: `${id}:${replayScope}` },
  );
  // The road our engine matched for the same window: the replay draws the road, never a GPS jump.
  const { data: roadTrail } = useApi(
    (signal) =>
      RoadService.getRoadTrailIfEnabled(
        track.registrationNumber,
        { from: track.from, to: track.to },
        signal,
      ),
    [track?.registrationNumber, track?.from, track?.to],
    {
      enabled: Boolean(track?.registrationNumber && track?.from && track?.to),
      scopeKey: `${track?.registrationNumber || ''}:${track?.from || ''}:${track?.to || ''}`,
    },
  );

  // While the truck is still on the road, ask where it is most likely
  // heading; failure just leaves the line out.
  const tripIsOpen = Boolean(trip) && notReachedYet(trip);
  const { data: whereNext } = useApi(
    (signal) => getWhereNext(trip?.registrationNumber, { signal }),
    [tripIsOpen ? trip?.registrationNumber : null],
    { enabled: tripIsOpen && Boolean(trip?.registrationNumber) },
  );

  // Route deviations are an owner/manager feed behind fleetIntelligence; any
  // failure (flag off, no access) just leaves the card out.
  const devWindow = deviationWindow(trip);
  const { data: deviationData, loading: deviationsLoading } = useApi(
    (signal) =>
      RouteHubService.getDeviationEvents({ autoTripId: id, ...devWindow, limit: 100 }, signal),
    [id, devWindow?.from, devWindow?.to],
    { enabled: canEdit && Boolean(devWindow) },
  );
  const deviations = deviationData?.records || null;
  // Toll plazas the truck drove through, scoped to this trip.
  const { data: tolls } = useApi((signal) => AutoTripService.tolls(id, { signal }), [id], {
    scopeKey: `tolls:${id}`,
  });
  const {
    data: fuelSummary,
    loading: fuelLoading,
    error: fuelError,
    refetch: refetchFuel,
  } = useApi((signal) => AutoTripService.fuelSummary(id, { signal }), [id], {
    scopeKey: `fuel:${id}`,
  });
  const {
    data: idling,
    loading: idlingLoading,
    error: idlingError,
  } = useApi((signal) => AutoTripService.idling(id, { signal }), [id], {
    scopeKey: `idling:${id}`,
  });

  // Loads, P&L and document packs: by the trip KEY, each only when its feature is on.
  const tripKey = trip?.key || null;
  const ops = useTripOpsData(tripKey, { loadsOn, costsOn });

  const confirmM = useMutation(AutoTripService.confirm);
  const dropM = useMutation(AutoTripService.drop);
  const dismissM = useMutation(AutoTripService.dismiss);
  const reviewM = useMutation(AutoTripService.reviewFuelIncident);
  const busy = confirmM.loading || dropM.loading || dismissM.loading;

  const act = useCallback(
    async (fn, payload, okMsg) => {
      try {
        const res = await fn(payload);
        toast.success(okMsg);
        // The structure-changing actions queue a background recompute (contract §1).
        if (res?.recompute?.queued) toast.info('Recalculating the affected trucks…');
        refetch();
        refetchTrack();
      } catch (e) {
        const raw = `${e?.message || ''} ${e?.code || ''}`;
        toast.error(
          /NO_STOP_IN_TRIP/i.test(raw)
            ? 'That place has no stop inside this trip — pick a stop in the timeline instead.'
            : e?.message || 'Action failed',
        );
      }
    },
    [refetch, refetchTrack],
  );

  const plan = useMemo(
    () =>
      withFuelIncidents(
        withTollPasses(timelinePlan(timelineTrip(trip, replayScope)), tolls?.passes, {
          includeReturn: replayScope === 'JOURNEY',
        }),
        fuelSummary?.fuelIncidents,
        { includeAll: replayScope === 'JOURNEY' },
      ),
    [trip, tolls, fuelSummary, replayScope],
  );

  const tabs = [
    { id: 'overview', label: 'Overview' },
    ...(loadsOn
      ? [
          { id: 'loads', label: 'Loads', count: ops.loads.data?.loads?.length ?? null },
          { id: 'papers', label: 'Papers' },
          { id: 'parties', label: 'Parties & gate' },
        ]
      : []),
    ...(costsOn ? [{ id: 'costs', label: 'Costs & P&L' }] : []),
  ];
  const [active, setActive] = useUrlTab(tabs.map((t) => t.id));

  if (loading && !trip) {
    return (
      <Shell>
        <TripDetailSkeleton canEdit={canEdit} />
      </Shell>
    );
  }
  if (error || !trip) {
    return (
      <Shell>
        <div className="atx-state">
          <span>Could not load this trip.</span>
          <button type="button" className="atx-btn atx-btn--sm" onClick={refetch}>
            Try again
          </button>
        </div>
      </Shell>
    );
  }

  const frozen = Boolean(trip.frozenAt);
  const open = notReachedYet(trip);
  // "Heading to <place> · ~<km> km · ETA <time>" — parts the prediction lacks
  // are omitted; nothing renders without a candidate place.
  const nextDest = open && !whereNext?.held ? (whereNext?.destinations?.[0] ?? null) : null;
  const destinationName = nextDest?.place?.name?.trim();
  const nextLine =
    destinationName && !/^unnamed\b/i.test(destinationName)
      ? [
          `Heading to ${destinationName}`,
          nextDest?.route?.km != null ? `~${Math.round(Number(nextDest.route.km))} km` : null,
          // An ETA already in the past is a prediction from stale data, not a time to show.
          nextDest?.eta?.at && new Date(nextDest.eta.at).getTime() > Date.now()
            ? `ETA ${fmtDayTime(nextDest.eta.at)}`
            : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : null;
  const hasTrack = (track?.points?.length || 0) > 1;
  const playable = (at) => hasTrack && inWindow(at, track);
  const playFrom = (at) => replayRef.current?.playFrom(at);
  const setDrop = (stop, markPlaceAsDrop) =>
    act(
      dropM.mutate,
      { id, stopId: stop._id, ...(markPlaceAsDrop ? { markPlaceAsDrop: true } : {}) },
      markPlaceAsDrop ? 'Drop set and the place saved as a drop place' : 'Drop updated',
    );
  const dest = destinationOf(trip);
  const lastDrop = trip.extraDrops?.length
    ? trip.extraDrops[trip.extraDrops.length - 1]
    : trip.drop;

  const summary = tripOpsSummary(ops.loads.data, ops.pnl.data, ops.packs.data || {});
  const notices = loadsOn
    ? tripOpsNotices(ops.loads.data?.loads, summary, { tripReg: trip.registrationNumber })
    : [];
  const tiles = opsTiles(summary, {
    loadsOn,
    costsOn,
    loadsLoading: ops.loads.loading,
    pnlLoading: ops.pnl.loading,
    packsLoading: ops.packs.loading,
  });
  const opsChanged = () => {
    ops.loads.refetch();
    if (costsOn) ops.pnl.refetch();
    ops.packs.refetch();
  };
  const goLoads = () => setActive('loads');
  // A frozen or confirmed trip may be answered too: only the drop and its totals change.
  const reviewFuelDrop = async (key, review) => {
    try {
      const res = await reviewM.mutate({ id, key, review });
      toast.success(REVIEW_SAVED[review] || 'Answer saved');
      refetchFuel();
      return res;
    } catch (e) {
      toast.error(e?.message || 'Could not save the answer');
      throw e;
    }
  };

  return (
    <div className="atx-page atx-page--detail">
      <div className="atx-wrap tdx-stack">
        <TripBackButton />
        <TripHeaderCard
          trip={trip}
          dest={dest}
          open={open}
          lastDrop={lastDrop}
          frozen={frozen}
          canEdit={canEdit}
          busy={busy}
          answerHref={answerPlaceHref(trip)}
          notices={notices}
          tiles={tiles}
          onGoTab={setActive}
          onConfirm={() => act(confirmM.mutate, { id }, 'Trip confirmed')}
          onDismiss={() => act(dismissM.mutate, { id }, 'Marked as not a real trip')}
        />
        <TripStatusNotes trip={trip} />
        {tabs.length > 1 ? (
          <OpsTabs tabs={tabs} active={active} onChange={setActive} label="Trip sections" />
        ) : null}

        {active === 'overview' ? (
          <TripOverviewPanel
            id={id}
            trip={trip}
            dest={dest}
            open={open}
            lastDrop={lastDrop}
            nextLine={nextLine}
            onRetry={refetch}
            replay={{
              ref: replayRef,
              scope: replayScope,
              setScope: setReplayScope,
              track,
              roadTrail,
              fuelIncidents: fuelSummary?.fuelIncidents,
              loading: trackLoading,
              error: trackError,
              autoPlay,
            }}
            timeline={{
              plan,
              canEdit: canEdit && !frozen,
              busy,
              playable,
              onPlay: playFrom,
              onSetDrop: setDrop,
            }}
            tolls={tolls}
            // The P&L replaces the Trip cost card only once it answers (D6);
            // until /trips/:tripKey/pnl is live, today's card stays.
            showTripCost={!costsOn || !ops.pnl.data}
            fuel={{
              summary: fuelSummary,
              loading: fuelLoading,
              error: fuelError,
              registrationNumber: trip.registrationNumber,
              playable,
              onPlay: playFrom,
              canReview: canEdit,
              onReview: reviewFuelDrop,
              focusKey: focusIncident,
            }}
            idling={{
              data: idling,
              loading: idlingLoading,
              error: idlingError,
            }}
            deviations={{
              show: canEdit,
              records: deviations,
              loading: deviationsLoading,
              focusId: focusDeviation,
            }}
          />
        ) : null}
        {active === 'loads' ? (
          <LoadsPanel
            trip={trip}
            tripKey={tripKey}
            loadsApi={ops.loads}
            canEdit={canEdit}
            onChanged={opsChanged}
          />
        ) : null}
        {active === 'papers' ? (
          <PapersPanel
            trip={trip}
            loadsApi={ops.loads}
            packsApi={ops.packs}
            canEdit={canEdit}
            gstOn={gstOn}
            onChanged={opsChanged}
            onGoLoads={goLoads}
          />
        ) : null}
        {active === 'parties' ? (
          <PartiesPanel
            trip={trip}
            loadsApi={ops.loads}
            canEdit={canEdit}
            onChanged={opsChanged}
            onGoLoads={goLoads}
          />
        ) : null}
        {active === 'costs' ? (
          <CostsPanel tripKey={tripKey} pnlApi={ops.pnl} canEdit={canEdit} onChanged={opsChanged} />
        ) : null}
      </div>
    </div>
  );
}
