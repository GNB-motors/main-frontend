import { googleMapsLoaderOptions } from '../../utils/googleMapsLoader.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLoadScript } from '@react-google-maps/api';
import { useFullPageLayout } from '../../hooks/usePageLayout';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext';
import { useConfirm } from '../../components/ui/confirmContext';
import { getUserRole } from '../../utils/session.js';
import { num } from '../../utils/formatMoney.js';
import PlaceHubMap from './PlaceHubMap.jsx';
import RoutesPanel from './panels/RoutesPanel.jsx';
import { decodeRoutes, filterRoutes, drawableRoutes, routeFitPoints } from './model/routes.js';
import PlaceHubDrawer from './PlaceHubDrawer.jsx';
import { canEditPlaces } from './model/placeHubConfig.js';
import useHtmlDark from './page/useHtmlDark.js';
import useMapFullScreen from './page/useMapFullScreen.js';
import placeHubTabs from './page/placeHubTabs.js';
import usePlaceHubData from './page/usePlaceHubData.js';
import useLiveIdlingRefresh from './page/useLiveIdlingRefresh.js';
import useLinkedPlace from './page/useLinkedPlace.js';
import usePlaceHubDerived from './page/usePlaceHubDerived.js';
import useStopAnswers from './page/useStopAnswers.js';
import usePlaceEditor from './page/usePlaceEditor.js';
import PlaceHubHeader from './page/PlaceHubHeader.jsx';
import PlaceHubTableTab from './page/PlaceHubTableTab.jsx';
import PlaceHubSideList from './page/PlaceHubSideList.jsx';
import MapToolbar from './page/MapToolbar.jsx';
import DraftHint from './page/DraftHint.jsx';
import Legend from './page/Legend.jsx';
import './intelligence/placeIntelligence.css';
import './PlaceHub.css';
import SapWorkspace from './intelligence/SapWorkspace';
import DeliveryRoutesPanel from './panels/DeliveryRoutesPanel.jsx';
import useDeliveryRouteMap from './page/useDeliveryRouteMap.js';
import './intelligence/DeliveryRoutes.css';

// Same libraries as the other place pages, so moving between them does not
// make @react-google-maps/api tear down and reload the Maps script.
/** Tabs drawn on the map; the rest are tables that take the whole body. */
const MAP_TABS = new Set(['places', 'idling', 'fuel', 'stops', 'routes']);

/**
 * Place Hub — one map for every place a fleet works with: warehouses, zones,
 * loading and unloading points, plus where trucks idle and where fuel goes
 * missing. It reads and writes the existing stores through their own APIs,
 * so the older pages (Warehouses, Geofence, Place Intelligence, Hotspots,
 * Idling Console) keep working side by side.
 */
export default function PlaceHubPage() {
  useFullPageLayout();
  const { isEnabled, ready } = useFeatureFlags();
  const confirm = useConfirm();
  const isDark = useHtmlDark();
  const canEdit = canEditPlaces(getUserRole());
  const isSuperAdmin = getUserRole() === 'SUPER_ADMIN';
  const [params, setParams] = useSearchParams();
  const { isLoaded, loadError } = useLoadScript(googleMapsLoaderOptions);

  // Idling, hotspots and Place Intelligence are manager-only on the backend;
  // asking for them as anyone else would only collect 403s.
  const allowZones = isEnabled('geofence');
  const allowSites = isEnabled('fleetIntelligence') && canEdit;
  const allowFuel = isEnabled('fuelIntegrity') && canEdit;
  const allowIdling = isEnabled('idlingConsole') && canEdit;

  /* ─── Data ────────────────────────────────────────────────────────────── */

  const {
    data,
    setData,
    errors,
    loading,
    loaded,
    loadPlaces,
    loadRejected,
    loadIdling,
    loadIdleHistory,
    loadFuel,
    loadDrain,
    loadStops,
    loadRoutes,
  } = usePlaceHubData({ ready, allowZones, allowSites, allowIdling, allowFuel });

  // Bumped after an answer or a refresh so the table tabs refetch with the map.
  const [version, setVersion] = useState(0);
  const refreshAll = () => {
    loadPlaces();
    loadIdling();
    loadFuel();
    if (loaded.idleHistory) loadIdleHistory();
    if (loaded.drain) loadDrain();
    if (loaded.stops) loadStops();
    if (loaded.routes) loadRoutes();
    setVersion((v) => v + 1);
  };
  const onLearned = () => {
    setVersion((v) => v + 1);
    loadPlaces();
  };

  /* ─── Tabs ────────────────────────────────────────────────────────────── */

  const tabs = placeHubTabs({
    allowIdling,
    allowFuel,
    allowSites,
    isSuperAdmin,
    allowHygiene: allowSites && isEnabled('placesHygiene'),
    hasHomes: (data?.summary?.homes || 0) > 0,
  });
  const requestedTab = params.get('tab') === 'deliveries' ? 'routes' : params.get('tab');
  const deliveryEnabled = allowSites && isEnabled('routesV2');
  const deliveryView =
    requestedTab === 'routes' &&
    deliveryEnabled &&
    params.get('routeView') !== 'movements' &&
    (params.get('routeView') === 'deliveries' ||
      params.get('tab') === 'deliveries' ||
      (!params.has('leg') && !params.has('place')));
  const tab = tabs.some((t) => t.id === requestedTab) ? requestedTab : 'places';

  // Old delivery IDs and movement IDs belong to different stores.
  useEffect(() => {
    if (params.get('tab') !== 'deliveries') return;
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('tab', 'routes');
        next.set('routeView', 'deliveries');
        if (next.has('leg')) {
          next.set('delivery', next.get('leg'));
          next.delete('leg');
        }
        return next;
      },
      { replace: true },
    );
  }, [params, setParams]);
  const setRouteView = (view) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('tab', 'routes');
      next.set('routeView', view);
      for (const key of ['leg', 'place', 'delivery', 'sapTab']) next.delete(key);
      return next;
    });
  };

  const [selectedId, setSelectedId] = useState(null);
  const [focus, setFocus] = useState(null);
  const [group, setGroup] = useState('all');
  const [query, setQuery] = useState('');
  const [idleView, setIdleView] = useState('live');
  const [fuelView, setFuelView] = useState('hotspots');
  const [satellite, setSatellite] = useState(false);
  const [showPoi, setShowPoi] = useState(false);
  const [showAllTolls, setShowAllTolls] = useState(false);
  const [showUsedTolls, setShowUsedTolls] = useState(false);
  const [showContext, setShowContext] = useState(true);
  const [fitNonce, setFitNonce] = useState(0);
  const [routeChip, setRouteChip] = useState('all');
  const [routeQuery, setRouteQuery] = useState('');
  const [routeSort, setRouteSort] = useState('runs');
  const [routeHover, setRouteHover] = useState(null);
  const [routeDetail, setRouteDetail] = useState(null);
  const [showRouteEngine, setShowRouteEngine] = useState(false);
  const routeId = tab === 'routes' && !deliveryView ? params.get('leg') : null;
  const routeSiteId = tab === 'routes' ? params.get('place')?.replace(/^site:/, '') || null : null;
  const pickRoute = useCallback(
    (id) => {
      setShowRouteEngine(false);
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id) next.set('leg', id);
          else next.delete('leg');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  const pickRouteSite = useCallback(
    (id) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('leg');
          if (id) next.set('place', `site:${id}`);
          else next.delete('place');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  useEffect(() => {
    if (tab !== 'routes' || deliveryView) return undefined;
    const escape = (e) => {
      if (e.key === 'Escape') pickRoute(null);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [tab, deliveryView, pickRoute]);
  const routeModel = useMemo(() => decodeRoutes(data.routes), [data.routes]);
  const routeLegs = useMemo(
    () =>
      filterRoutes(routeModel.legs, {
        chip: routeChip,
        query: routeQuery,
        sort: routeSort,
        siteId: routeSiteId,
      }),
    [routeModel, routeChip, routeQuery, routeSort, routeSiteId],
  );
  const routeSelection = routeModel.legs.find((l) => String(l._id) === routeId);
  const routeLines = useMemo(
    () =>
      drawableRoutes(
        routeSelection && !routeLegs.includes(routeSelection)
          ? [...routeLegs, routeSelection]
          : routeLegs,
      ),
    [routeLegs, routeSelection],
  );
  const routePoints = useMemo(() => routeFitPoints(routeLegs), [routeLegs]);
  const selectedRoutePoints = useMemo(
    () => routeSelection?.segments.flat() || [],
    [routeSelection],
  );

  const setTab = (id) => {
    setSelectedId(null);
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.delete('leg');
        next.delete('place');
        next.delete('delivery');
        next.delete('routeView');
        next.delete('sapTab');
        if (id === 'places') next.delete('tab');
        else next.set('tab', id);
        return next;
      },
      { replace: true },
    );
  };

  // Each tab's own data loads the first time it is opened.
  useEffect(() => {
    if (ready && tab === 'routes' && !deliveryView && !loaded.routes) loadRoutes();
  }, [ready, tab, deliveryView, loaded.routes, loadRoutes]);
  useEffect(() => {
    if (tab === 'stops' && !loaded.stops) loadStops();
  }, [tab, loaded.stops, loadStops]);
  useEffect(() => {
    if (tab === 'idling' && !loaded.idleHistory) loadIdleHistory();
  }, [tab, loaded.idleHistory, loadIdleHistory]);
  useEffect(() => {
    if (tab === 'fuel' && !loaded.drain) loadDrain();
  }, [tab, loaded.drain, loadDrain]);
  useEffect(() => {
    if (group === 'rejected' && !loaded.rejected) loadRejected();
  }, [group, loaded.rejected, loadRejected]);

  useLiveIdlingRefresh({ tab, allowIdling, setData });

  /* ─── Derived ─────────────────────────────────────────────────────────── */

  const {
    places,
    counts,
    totals,
    reviewLoaded,
    lowLoaded,
    visiblePlaces,
    contextPlaces,
    siteOf,
    stopGroups,
    live,
    liveTotals,
    idleSpots,
    historyTotals,
    hotspots,
    drainCells,
    fuel,
    selection,
    fitPoints,
  } = usePlaceHubDerived({ data, group, query, showContext, selectedId, tab });
  const delivery = useDeliveryRouteMap({
    enabled: ready && tab === 'routes' && deliveryView,
    version,
    params,
    setParams,
    siteOf,
  });
  const sapView = deliveryView ? delivery.sapTab : null;
  const subView = { places: group, idling: idleView, fuel: fuelView }[tab] || '';
  const fitKey = `${tab}:${subView}:${loaded[tab] ? 1 : 0}:${fitNonce}`;

  /* ─── Selection ───────────────────────────────────────────────────────── */

  const focusOn = useCallback((lat, lng, zoom) => {
    setFocus({ lat, lng, zoom, key: `${lat}:${lng}:${Date.now()}` });
  }, []);

  const pickFromList = useCallback(
    (id, lat, lng) => {
      setSelectedId(id);
      focusOn(lat, lng, 14);
    },
    [focusOn],
  );

  const linkedHotspot = params.get('hotspot');
  useEffect(() => {
    if (tab !== 'fuel' || !linkedHotspot) return;
    const hotspot = hotspots.find((item) => item.sourceId === linkedHotspot);
    if (!hotspot) return;
    pickFromList(hotspot.id, hotspot.lat, hotspot.lng);
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('hotspot');
        return next;
      },
      { replace: true },
    );
  }, [tab, linkedHotspot, hotspots, pickFromList, setParams]);

  // Opening the detail column narrows the map, so a marker clicked near the
  // right edge would slide out of view — re-centre on it, without zooming.
  const pointsById = useMemo(
    () =>
      new Map(
        [
          ...places,
          ...live.map((e) => ({ id: `live:${e._id}`, lat: Number(e.lat), lng: Number(e.lng) })),
          ...idleSpots,
          ...hotspots,
          ...drainCells,
          ...stopGroups,
        ].map((p) => [p.id, p]),
      ),
    [places, live, idleSpots, hotspots, drainCells, stopGroups],
  );
  const pickFromMap = useCallback(
    (id) => {
      setSelectedId(id);
      const p = pointsById.get(id);
      if (p) focusOn(p.lat, p.lng, null);
    },
    [focusOn, pointsById],
  );

  useLinkedPlace({
    params: tab === 'routes' ? new URLSearchParams() : params,
    setParams,
    loaded,
    places,
    allowSites,
    pickFromList,
    setGroup,
    setData,
  });

  /** Opens a detected place on the Places tab — from a stop, a facility or a link. */
  const openSite = useCallback(
    (siteId) => {
      setSelectedId(null);
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('tab');
          next.set('place', `site:${siteId}`);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  /* ─── Unexplained stops: answers ──────────────────────────────────────── */

  const { stopsBusy, answerStops } = useStopAnswers({ loadStops, loadPlaces });

  /* ─── Add / edit ──────────────────────────────────────────────────────── */

  const {
    draft,
    draftErrors,
    saving,
    startAdd,
    startEdit,
    changeDraft,
    changeDraftFromMap,
    markTouched,
    changeKind,
    cancelDraft,
    save,
    removePlace,
    toggleHotspot,
    hiddenPlaceId,
  } = usePlaceEditor({ confirm, focusOn, tab, setTab, setSelectedId, loadPlaces, loadFuel });

  const onMapSearch = (loc) => {
    focusOn(loc.lat, loc.lng, 15);
    if (draft && draft.shape === 'circle') changeDraft({ center: { lat: loc.lat, lng: loc.lng } });
  };

  const [vehicleHalts, setVehicleHalts] = useState([]);
  const [vehicleLabel, setVehicleLabel] = useState(null);

  const onVehiclePick = async (row) => {
    const reg = row.registrationNumber;
    setVehicleLabel(reg);
    setVehicleHalts([]);
    try {
      const { LiveTrackingService } = await import('../LiveTracking/LiveTrackingService.jsx');
      const res = await LiveTrackingService.getHabitualHalts(reg, { days: 30 });
      const records = res.records || [];
      setVehicleHalts(records);
      if (records.length) {
        const lats = records.map((r) => r.lat);
        const lngs = records.map((r) => r.lng);
        const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
        const midLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
        focusOn(midLat, midLng, 11);
      }
    } catch {
      // habitual halts unavailable — still show the label
    }
  };

  const onVehicleClear = () => {
    setVehicleLabel(null);
    setVehicleHalts([]);
  };

  const unexplainedHours = data.summary?.unproductive?.hours;
  const tabBadge = {
    places: loaded.places ? num(totals.places) : null,
    idling: loaded.idling ? num(liveTotals.count) : null,
    fuel: loaded.fuel ? num(fuel.active) : null,
    stops: unexplainedHours ? `${num(unexplainedHours)} h` : null,
  };
  const activeSelection =
    tab !== 'routes'
      ? selection
      : deliveryView
        ? { kind: 'delivery', item: delivery.selected }
        : { kind: 'leg', item: routeSelection };
  const panelOpen = Boolean(draft || activeSelection?.item);
  const isMapTab = MAP_TABS.has(tab) && !sapView;
  const mapScreen = useMapFullScreen({ enabled: isMapTab });
  const lastRunAt = data.summary?.lastRunAt;

  /* ─── Render ──────────────────────────────────────────────────────────── */

  return (
    <div className="ph-page">
      <PlaceHubHeader
        tabs={tabs}
        tab={tab}
        tabBadge={tabBadge}
        setTab={setTab}
        lastRunAt={lastRunAt}
        refreshAll={refreshAll}
        loading={loading}
        canEdit={canEdit}
        allowFuel={allowFuel}
        isMapTab={isMapTab}
        startAdd={startAdd}
      />

      {tab === 'routes' && deliveryEnabled && (
        <div className="ud-view-bar">
          <nav className="ud-segmented" aria-label="Route views">
            <button
              type="button"
              aria-pressed={deliveryView}
              onClick={() => setRouteView('deliveries')}
            >
              Delivery routes
            </button>
            <button
              type="button"
              aria-pressed={!deliveryView}
              onClick={() => setRouteView('movements')}
            >
              All movements
            </button>
          </nav>
          {!deliveryView && (
            <p>
              Travel between places, including intermediate stops and empty journeys. Counts are
              movement passes.
            </p>
          )}
        </div>
      )}
      {sapView && (
        <section className="ph-insight" aria-label="SAP">
          <SapWorkspace view={sapView} onView={delivery.setIntent} onChanged={delivery.refresh} />
        </section>
      )}
      {!isMapTab && !deliveryView && (
        <PlaceHubTableTab
          tab={tab}
          tabs={tabs}
          version={version}
          isEnabled={isEnabled}
          onLearned={onLearned}
          openSite={openSite}
        />
      )}

      {/* Hidden, not unmounted, on the table tabs: every new map is a billed map load. */}
      <div
        className={`ph-body${panelOpen ? ' has-panel' : ''}${mapScreen.fullScreen ? ' is-full' : ''}`}
        hidden={!isMapTab}
      >
        {tab === 'routes' && deliveryView ? (
          <DeliveryRoutesPanel d={delivery} />
        ) : tab === 'routes' ? (
          <RoutesPanel
            data={data.routes}
            legs={routeLegs}
            sites={routeModel.sites}
            loading={!loaded.routes || loading.routes}
            error={errors.routes}
            chip={routeChip}
            onChip={(value) => {
              setRouteChip(value);
              pickRoute(null);
            }}
            query={routeQuery}
            onQuery={setRouteQuery}
            sort={routeSort}
            onSort={setRouteSort}
            siteId={routeSiteId}
            onSite={pickRouteSite}
            selectedId={routeId}
            hoveredId={routeHover}
            onHover={setRouteHover}
            onPick={pickRoute}
            onRetry={loadRoutes}
          />
        ) : (
          <PlaceHubSideList
            tab={tab}
            loading={loading}
            errors={errors}
            data={data}
            visiblePlaces={visiblePlaces}
            counts={counts}
            group={group}
            setGroup={setGroup}
            query={query}
            setQuery={setQuery}
            vehicleLabel={vehicleLabel}
            vehicleHalts={vehicleHalts}
            onVehiclePick={onVehiclePick}
            onVehicleClear={onVehicleClear}
            onPickVehicleHalt={(h) => focusOn(h.lat, h.lng, 14)}
            selectedId={selectedId}
            pickFromList={pickFromList}
            canEdit={canEdit}
            startAdd={startAdd}
            reviewLoaded={reviewLoaded}
            lowLoaded={lowLoaded}
            idleView={idleView}
            setIdleView={setIdleView}
            live={live}
            liveTotals={liveTotals}
            idleSpots={idleSpots}
            historyTotals={historyTotals}
            fuelView={fuelView}
            setFuelView={setFuelView}
            hotspots={hotspots}
            drainCells={drainCells}
            fuel={fuel}
            stopGroups={stopGroups}
            siteOf={siteOf}
          />
        )}

        <section className="ph-mapwrap" aria-label="Map">
          <PlaceHubMap
            isLoaded={isLoaded}
            loadError={loadError}
            isDark={isDark}
            satellite={satellite}
            tab={tab}
            places={visiblePlaces}
            contextPlaces={contextPlaces}
            idleLive={live}
            idleSpots={idleSpots}
            hotspots={hotspots}
            drainCells={drainCells}
            stopGroups={stopGroups}
            vehicleHalts={vehicleHalts}
            showPoi={showPoi}
            showAllTolls={showAllTolls}
            showUsedTolls={showUsedTolls}
            hiddenPlaceId={hiddenPlaceId}
            selectedId={selectedId}
            onSelect={pickFromMap}
            draft={draft}
            onDraftChange={changeDraftFromMap}
            routes={
              deliveryView
                ? {
                    lines: delivery.lines,
                    sites: delivery.sites,
                    selectedId: delivery.selectedId,
                    hoveredId: delivery.hoveredId,
                    onPick: delivery.pick,
                    onHover: delivery.setHoveredId,
                    onSite: delivery.setSiteId,
                    detail: null,
                    showEngine: false,
                  }
                : {
                    lines: routeLines,
                    sites: routeModel.sites,
                    selectedId: routeId,
                    hoveredId: routeHover,
                    onPick: pickRoute,
                    onHover: setRouteHover,
                    onSite: pickRouteSite,
                    detail: routeDetail,
                    showEngine: showRouteEngine,
                  }
            }
            fitPoints={
              tab === 'routes' && deliveryView
                ? delivery.fitPoints
                : tab === 'routes'
                  ? routeSelection
                    ? selectedRoutePoints
                    : routePoints
                  : fitPoints
            }
            fitKey={
              tab === 'routes' && deliveryView
                ? `${fitNonce}:${delivery.fitKey}`
                : tab === 'routes'
                  ? `${fitKey}:${data.routes?.generatedAt || ''}:${routeId || ''}:${routeChip}:${routeSiteId || ''}:${routeQuery}`
                  : fitKey
            }
            focus={focus}
          />

          <MapToolbar
            isLoaded={isLoaded}
            onMapSearch={onMapSearch}
            tab={tab}
            showContext={showContext}
            setShowContext={setShowContext}
            showPoi={showPoi}
            setShowPoi={setShowPoi}
            showAllTolls={showAllTolls}
            showUsedTolls={showUsedTolls}
            setShowAllTolls={setShowAllTolls}
            setShowUsedTolls={setShowUsedTolls}
            satellite={satellite}
            setSatellite={setSatellite}
            setFitNonce={setFitNonce}
            fullScreen={mapScreen.fullScreen}
            onFullScreen={mapScreen.toggle}
          />

          {draft && <DraftHint draft={draft} />}

          <Legend
            isDark={isDark || satellite}
            tab={tab}
            places={visiblePlaces}
            showContext={showContext && tab !== 'places'}
            showPoi={showPoi}
            showAllTolls={showAllTolls}
            showUsedTolls={showUsedTolls}
          />
        </section>

        {panelOpen && (
          <PlaceHubDrawer
            selection={activeSelection}
            draft={draft}
            places={places}
            canEdit={canEdit}
            disclaimer={data.drain?.disclaimer}
            onClose={() =>
              tab !== 'routes'
                ? setSelectedId(null)
                : deliveryView
                  ? delivery.pick(null)
                  : pickRoute(null)
            }
            delivery={delivery}
            routeSites={routeModel.sites}
            onPickRoute={pickRoute}
            onRouteDetail={setRouteDetail}
            showRouteEngine={showRouteEngine}
            onShowRouteEngine={setShowRouteEngine}
            version={version}
            onEdit={startEdit}
            onDelete={removePlace}
            onReviewed={onLearned}
            onAdd={startAdd}
            onToggleHotspot={toggleHotspot}
            siteOf={siteOf}
            stopsBusy={stopsBusy}
            onAnswerStops={answerStops}
            onOpenSite={openSite}
            editor={{
              errors: draftErrors,
              saving,
              isLoaded,
              allowHotspot: allowFuel,
              onChange: changeDraft,
              onBlurField: markTouched,
              onKind: changeKind,
              onPick: (loc) => focusOn(loc.lat, loc.lng, 16),
              onCancel: cancelDraft,
              onSave: save,
            }}
          />
        )}
      </div>
    </div>
  );
}
