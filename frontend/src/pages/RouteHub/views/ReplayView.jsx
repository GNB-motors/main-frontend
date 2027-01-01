import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import RouteHubService from '../../../services/RouteHubService';
import { L, useLeafletMap } from '../routeHubMap';
import RoadService from '../../../services/RoadService';
import { clipLayersAt, positionAt as roadPositionAt, toLatLngPairs } from '../../../lib/roadTrail';
import { replayWindow } from '../overspeedReplay';
import {
  DEFAULT_LIMIT_KMH,
  DEFAULT_DUR_MIN,
  MAP_FIT,
  PLAYBACK_BASE_SEC,
} from './replay/replayConstants.js';
import { shownDates, windowForRange, tripWindow } from './replay/replayWindows.js';
import buildTrip from './replay/buildTrip.js';
import { travelledPieces } from './replay/replayPath.js';
import sampleAt from './replay/sampleAt.js';
import tripStats from './replay/tripStats.js';
import useReplayLayers from './replay/useReplayLayers.js';
import ReplayToolbar from './replay/ReplayToolbar.jsx';
import ReplayStatsHead from './replay/ReplayStatsHead.jsx';
import ReplayPerspectiveBar from './replay/ReplayPerspectiveBar.jsx';
import ReplayHud from './replay/ReplayHud.jsx';
import ReplayPlayer from './replay/ReplayPlayer.jsx';
import TripLog from './replay/TripLog.jsx';
import UnavailableNotice from './replay/UnavailableNotice.jsx';
import ReplayProblem from './replay/ReplayProblem.jsx';
import TruncatedNotice from './replay/TruncatedNotice.jsx';
import useErpTrips from './replay/useErpTrips.js';
import useParkedPlace from './replay/useParkedPlace.js';
import { movementNote } from './replay/replayMovement.js';

/** What the trip log says while there is no replay; the notice above has the detail. */
const PROBLEM_TEXT = {
  failed: 'The replay could not be loaded.',
  empty: 'The truck sent no position in these dates.',
};

export default function ReplayView({ params, toast }) {
  // Opened from the overspeed audit (?from&to&at&limit&dur): that window, at that event.
  const linked = useMemo(() => replayWindow(params), [params]);
  const limitKmh = linked?.limitKmh || DEFAULT_LIMIT_KMH;
  const durMin = linked?.durMin || DEFAULT_DUR_MIN;
  const [vehicles, setVehicles] = useState([]);
  const [reg, setReg] = useState('');
  const [range, setRange] = useState(linked ? 'custom' : 'today');
  const [dates, setDates] = useState(() =>
    shownDates(linked || { from: new Date(), to: new Date() }, Boolean(linked)),
  );
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(false);
  // What stands in the way of a replay: `input` (a choice to correct), `failed`
  // (the request broke; `cause` is why) or `empty` (the truck sent nothing).
  const [problem, setProblem] = useState(null);
  // Set when the server capped the window, so the replay can say it is thinned out.
  const [trailMeta, setTrailMeta] = useState(null);

  // ERP trips for the selected vehicle. Picking one switches the replay from
  // "whatever fell inside these dates" to the real trip: its window comes from the
  // GPS-proven yard exit/return, so the timeline's start and end mean something.
  const [erpTripId, setErpTripId] = useState(params.get('trip') || '');

  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [persp, setPersp] = useState('flat');

  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const tRef = useRef(0);
  tRef.current = t;

  const vehicle = vehicles.find((v) => v.registrationNumber === reg);
  const { erpTrips, erpTripsError, retryErpTrips } = useErpTrips(vehicle?._id);
  const parkedPlace = useParkedPlace(reg, trip);

  const { containerRef, mapRef, mapError, tileError, retry: retryMap } = useLeafletMap({});
  const runRef = useRef(null);
  const truckRef = useRef(null);

  useEffect(() => {
    const ac = new AbortController();
    RouteHubService.getVehicles(ac.signal)
      .then((list) => {
        setVehicles(list);
        const wanted = params.get('v');
        const match = list.find((v) => v._id === wanted || v.registrationNumber === wanted);
        setReg((r) => r || match?.registrationNumber || list[0]?.registrationNumber || '');
      })
      .catch(() => {
        if (!ac.signal.aborted) setProblem({ kind: 'input', text: 'Could not load vehicles.' });
      });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const appliedVehicleRef = useRef(null);
  // Search selections can change the replay URL while this tab stays mounted.
  useEffect(() => {
    const wanted = params.get('v');
    if (!wanted || appliedVehicleRef.current === wanted) return;
    const match = vehicles.find(
      (item) => item._id === wanted || item.registrationNumber === wanted,
    );
    if (!match) return;
    appliedVehicleRef.current = wanted;
    if (match.registrationNumber !== reg) {
      setTrip(null);
      setErpTripId('');
      setProblem(null);
      setReg(match.registrationNumber);
    }
  }, [params, vehicles, reg]);

  const requestRef = useRef(0);
  useEffect(
    () => () => {
      requestRef.current += 1;
    },
    [],
  );

  const load = useCallback(
    async (
      nextReg = reg,
      nextRange = range,
      nextTripId = erpTripId,
      tripRow = null,
      picked = dates,
    ) => {
      if (!nextReg) {
        setProblem({ kind: 'input', text: 'Select a vehicle to load its replay.' });
        return false;
      }
      const vehicle = vehicles.find((v) => v.registrationNumber === nextReg);
      // A picked trip defines its own window. Anchors first (GPS-proven), falling
      // back to the ERP timestamps when the trip has not been anchored yet — those
      // are operator-typed and can be hours off, which is exactly why the labels
      // stay honest about which source they came from.
      const win = tripRow
        ? tripWindow(tripRow)
        : nextRange === 'linked' && linked
          ? { from: linked.from, to: linked.to }
          : windowForRange(nextRange, picked.from, picked.to);
      if (
        !Number.isFinite(win.from.getTime()) ||
        !Number.isFinite(win.to.getTime()) ||
        win.from > win.to
      ) {
        setProblem({ kind: 'input', text: 'Choose valid dates with From on or before To.' });
        return false;
      }
      // A trip or a linked event has its own hours; the quick ranges are whole days.
      setDates(
        nextRange === 'custom' && !tripRow
          ? picked
          : shownDates(win, Boolean(tripRow) || nextRange === 'linked'),
      );
      const requestId = ++requestRef.current;
      setLoading(true);
      setProblem(null);
      setTrailMeta(null);
      try {
        const window = { from: win.from.toISOString(), to: win.to.toISOString() };
        const [trail, os, dev, anchors, road] = await Promise.all([
          RouteHubService.getTrail(nextReg, { ...window, limit: 5000 }),
          vehicle?._id
            ? RouteHubService.getOverspeedEvents({
                vehicleId: vehicle._id,
                ...window,
                speedKmh: limitKmh,
                durationSec: durMin * 60,
              })
                .then((result) => result.events || [])
                .catch(() => [])
            : Promise.resolve([]),
          RouteHubService.getDeviationEvents({ vehicle: nextReg, ...window, limit: 50 })
            .then((result) => result.records || [])
            .catch(() => []),
          RouteHubService.getTripAnchors(nextTripId),
          RoadService.getRoadTrailIfEnabled(nextReg, window),
        ]);
        if (requestId !== requestRef.current) return false;
        setTrailMeta(
          trail?.truncated
            ? { totalCount: trail.totalCount ?? null, shown: (trail.points || []).length }
            : null,
        );
        const built = buildTrip(trail.points, os, dev, anchors, road);
        setTrip(built);
        const startT =
          built && nextRange === 'linked' && linked?.at
            ? Math.max(
                0,
                Math.min(1, (linked.at - built.startAt) / (built.durationMin * 60000 || 1)),
              )
            : 0;
        setT(startT);
        setPlaying(false);
        if (!built) setProblem({ kind: 'empty' });
        return Boolean(built);
      } catch (e) {
        if (requestId !== requestRef.current) return false;
        setTrip(null);
        setProblem({
          kind: 'failed',
          cause: e,
          retry: () => load(nextReg, nextRange, nextTripId, tripRow, picked),
        });
        return false;
      } finally {
        if (requestId === requestRef.current) setLoading(false);
      }
    },
    [reg, range, dates, vehicles, erpTripId, linked, limitKmh, durMin],
  );

  useEffect(() => {
    if (reg && !trip && !loading && !problem) load(reg, linked ? 'linked' : range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reg]);

  // Deep link (?trip=<id>) — once the trip row is in hand, replay it directly so the
  // link lands on the trip, not on a date range that happens to contain it.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current || !erpTripId || !erpTrips.length) return;
    const row = erpTrips.find((t) => String(t._id) === String(erpTripId));
    if (!row) return;
    deepLinked.current = true;
    setRange('custom');
    load(reg, 'custom', erpTripId, row);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [erpTripId, erpTrips]);

  const pickTrip = (id) => {
    setErpTripId(id);
    setTrip(null);
    if (!id) {
      load(reg, range, '', null);
      return;
    }
    const row = erpTrips.find((t) => String(t._id) === String(id));
    setRange('custom');
    load(reg, 'custom', id, row).then((loaded) => {
      if (loaded) toast(`Replaying ${row?.tripNumber || 'trip'}`);
    });
  };

  useReplayLayers({ mapRef, trip, limitKmh, runRef, truckRef, setPlaying, setT });

  const frame = trip ? sampleAt(trip, t) : null;

  // Imperative paint: Leaflet owns these objects, so the animation writes to
  // them directly instead of re-rendering the map on every tick.
  useEffect(() => {
    if (!trip || !frame || !truckRef.current || !runRef.current) return;
    const onRoad = trip.roadLayers.length
      ? roadPositionAt(trip.roadLayers, frame.at.getTime())
      : null;
    truckRef.current.setLatLng(onRoad ? [onRoad.lat, onRoad.lng] : frame.ll);
    if (trip.roadLayers.length) {
      const travelled = clipLayersAt(trip.roadLayers, frame.at.getTime()).filter(
        (l) => l.kind !== 'RAW' && l.kind !== 'INFERRED',
      );
      runRef.current.setLatLngs(
        travelled.length ? travelled.map((l) => toLatLngPairs(l.path)) : [frame.ll],
      );
    } else {
      const driven = travelledPieces(trip.pieces, frame.upto, frame.ll);
      runRef.current.setLatLngs(driven.length ? driven : [frame.ll]);
    }
    const el = truckRef.current.getElement()?.querySelector('.rh-truck');
    if (el) {
      const speed = frame.speed;
      const overLimit = typeof speed === 'number' && Number.isFinite(speed) && speed > limitKmh;
      el.classList.toggle('fast', overLimit);
    }
    if (persp === 'follow' && mapRef.current)
      mapRef.current.setView(frame.ll, 12, { animate: false });
  }, [trip, frame, persp, mapRef, limitKmh]);

  useEffect(() => {
    if (!playing || !trip) return undefined;
    lastRef.current = performance.now();
    const tick = (ts) => {
      const dt = (ts - lastRef.current) / 1000;
      lastRef.current = ts;
      const next = Math.min(1, tRef.current + dt / (PLAYBACK_BASE_SEC / speed));
      setT(next);
      if (next >= 1) {
        setPlaying(false);
        toast('Replay complete');
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, speed, trip, toast]);

  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    if (persp === 'flat') {
      map.dragging.enable();
      if (trip) map.fitBounds(L.latLngBounds(trip.path), MAP_FIT);
    } else {
      map.dragging.disable();
    }
    const id = setTimeout(() => map.invalidateSize(), 340);
    return () => clearTimeout(id);
  }, [persp, trip, mapRef]);

  const scrubRef = useRef(null);
  const scrubTo = (ev) => {
    const r = scrubRef.current.getBoundingClientRect();
    setT(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)));
  };

  const stats = useMemo(() => tripStats(trip), [trip]);

  return (
    <section className="view">
      <div className="phead">
        <div className="t">
          <h2>Route replay</h2>
          <p>
            Play back any trip from position history. Overspeed, deviation and stop events are
            pinned to the timeline.
          </p>
        </div>
      </div>

      <ReplayToolbar
        reg={reg}
        setReg={setReg}
        setTrip={setTrip}
        erpTripId={erpTripId}
        setErpTripId={setErpTripId}
        erpTrips={erpTrips}
        pickTrip={pickTrip}
        load={load}
        range={range}
        setRange={setRange}
        vehicles={vehicles}
        dates={dates}
        loading={loading}
        toast={toast}
      />

      {erpTripsError ? (
        <UnavailableNotice
          title="ERP trip context unavailable."
          message="The booked trips for this vehicle could not be loaded, so the replay below uses the date range only."
          error={erpTripsError}
          onRetry={retryErpTrips}
        />
      ) : null}

      <ReplayProblem problem={problem} registrationNumber={reg} />
      {trailMeta ? <TruncatedNotice {...trailMeta} /> : null}

      <div className="card">
        <ReplayStatsHead vehicle={vehicle} trip={trip} loading={loading} stats={stats} />
        <ReplayPerspectiveBar persp={persp} setPersp={setPersp} />

        <div className="rgrid">
          <div>
            <div className={`persp ${persp === 'flat' ? '' : persp}`}>
              <div className="lmap" ref={containerRef} />
              {loading ? <div className="ov ovs-notice">Loading replay…</div> : null}
              {mapError || tileError ? (
                <div className="rhm-map-note" role="status">
                  <b>The map could not be loaded.</b>
                  <span>The trip log and the figures beside it are still complete.</span>
                  {retryMap ? (
                    <button type="button" className="btn btn--sm" onClick={retryMap}>
                      Retry map
                    </button>
                  ) : null}
                </div>
              ) : null}
              <ReplayHud frame={frame} limitKmh={limitKmh} />
            </div>

            <ReplayPlayer
              playing={playing}
              setPlaying={setPlaying}
              trip={trip}
              t={t}
              setT={setT}
              frame={frame}
              scrubRef={scrubRef}
              scrubTo={scrubTo}
              speed={speed}
              setSpeed={setSpeed}
            />
          </div>

          <TripLog
            trip={trip}
            note={movementNote(trip, parkedPlace)}
            error={problem ? (PROBLEM_TEXT[problem.kind] ?? problem.text) : null}
            loading={loading}
            setPlaying={setPlaying}
            setT={setT}
          />
        </div>
      </div>
    </section>
  );
}
