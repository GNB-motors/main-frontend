import { IntelligenceViewSwitcher, IntelligenceMapWorkspace } from './IntelligenceWorkspace.jsx';
import useUrlFilter from '@/hooks/useUrlFilter';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Timer } from 'lucide-react';
import IdlingConsoleService from '../IdlingConsole/IdlingConsoleService.js';
import DriverVehicleAssignmentService from '@/services/DriverVehicleAssignmentService';
import { filterIdleEvents } from './idlingDriverFilter';
import { istWindow, openIdlesInWindow } from './idlingWindow';
import PlaceHubService from '../PlaceHub/PlaceHubService.js';
import {
  clusterIdleEvents,
  idleHistoryTotals,
  liveIdleTotals,
} from '../PlaceHub/model/idleSpots.js';
import IdlingPanel from '../PlaceHub/panels/IdlingPanel.jsx';
import LiveIdleDetail from '../PlaceHub/drawer/LiveIdleDetail.jsx';
import IdleSpotDetail from '../PlaceHub/drawer/IdleSpotDetail.jsx';
import useHtmlDark from '../PlaceHub/page/useHtmlDark.js';
import InstancesTab from './InstancesTab';
import IdlingPeriodRead from './IdlingPeriodRead';
import { useVisibleInterval } from '@/hooks/useVisibleInterval';
import './drivingReference.css';
import './idlingMileageStyle.css';
import RiskMapCanvas from './RiskMapCanvas';
import '../PlaceHub/PlaceHub.css';
import './IntelligencePage.css';

const IDLE_PAGE_SIZE = 100;
const MAX_IDLE_PAGES = 5;

const isCanceled = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';

export default function IdlingTab({ from, to, vehicle = '', driver = '' }) {
  const [subView, setSubView] = useUrlFilter('idleSubview', 'map', ['map', 'instances']);
  const [view, setView] = useUrlFilter('idleView', 'live', ['live', 'spots']);
  // "1" lists stops under the idle limit too. They are never counted as excess.
  const [idleShort, setIdleShort] = useUrlFilter('idleShort', '', ['', '1']);
  const [selectedId, setSelectedId] = useState(null);

  const [live, setLive] = useState([]);
  const [history, setHistory] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [idleSetting, setIdleSetting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const isDark = useHtmlDark();

  const controllerRef = useRef(null);

  const loadData = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const signal = controller.signal;

    setLoading(true);
    setAssignments([]);
    setSelectedId(null);
    setErrors({});

    try {
      const range = istWindow(from, to);

      const [liveRes, historyPages, settingRes, driverAssignments] = await Promise.all([
        IdlingConsoleService.getLive({ signal }).catch((err) => {
          if (isCanceled(err)) throw err;
          setErrors((e) => ({ ...e, 'live idling': 'Could not load live idling' }));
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
              if (page >= (res.meta?.totalPages || 1)) break;
              if (page === MAX_IDLE_PAGES && res.meta?.totalPages > MAX_IDLE_PAGES) {
                wasTruncated = true;
              }
            }
          } catch (err) {
            if (isCanceled(err)) throw err;
            setErrors((e) => ({ ...e, 'idle history': 'Could not load idle history' }));
          }
          return { rows, wasTruncated };
        })(),
        PlaceHubService.loadIdleSetting({ signal }).catch((err) => {
          if (isCanceled(err)) throw err;
          return null;
        }),
        (async () => {
          if (!driver) return [];
          const rows = [];
          try {
            for (let page = 1, totalPages = 1; page <= totalPages; page++) {
              const res = await DriverVehicleAssignmentService.getAssignmentPage(
                { driverId: driver, includePast: true, page, limit: 200 },
                { signal },
              );
              rows.push(...res.results);
              totalPages = res.meta?.totalPages || 1;
            }
            return rows;
          } catch (err) {
            if (isCanceled(err)) throw err;
            setErrors((e) => ({
              ...e,
              'driver assignments': 'Could not load recorded driver assignments',
            }));
            return [];
          }
        })(),
      ]);

      if (signal.aborted) return;
      setLive(liveRes || []);
      setHistory(historyPages.rows || []);
      setTruncated(historyPages.wasTruncated);
      setIdleSetting(settingRes);
      setAssignments(driverAssignments);
      setLoading(false);
    } catch (err) {
      if (!isCanceled(err)) {
        setLoading(false);
      }
    }
  }, [from, to, driver]);

  useEffect(() => {
    loadData();
    return () => {
      controllerRef.current?.abort();
    };
  }, [loadData]);

  // Periodic refresh for live idling every 30 seconds — but only while the
  // tab is looked at; a hidden tab reads again the moment it is looked at.
  useVisibleInterval(() => {
    if (subView === 'map' && view === 'live') {
      IdlingConsoleService.getLive()
        .then((data) => {
          if (Array.isArray(data)) setLive(data);
        })
        .catch(() => {});
    }
  }, 30000);

  const filteredLive = useMemo(
    () => filterIdleEvents(live, { vehicle, driver, assignments }),
    [live, vehicle, driver, assignments],
  );
  const filteredHistory = useMemo(
    () => filterIdleEvents(history, { vehicle, driver, assignments }),
    [history, vehicle, driver, assignments],
  );
  const spots = useMemo(() => clusterIdleEvents(filteredHistory), [filteredHistory]);

  const filteredSpots = useMemo(() => {
    if (!vehicle) return spots;
    const v = vehicle.trim().toLowerCase();
    return spots.filter((s) => s.trucks?.some((t) => t.toLowerCase().includes(v)));
  }, [spots, vehicle]);

  const liveTotals = useMemo(() => liveIdleTotals(filteredLive), [filteredLive]);
  const openInPeriod = useMemo(
    () => openIdlesInWindow(filteredLive, istWindow(from, to)),
    [filteredLive, from, to],
  );
  const historyTotals = useMemo(() => idleHistoryTotals(filteredHistory), [filteredHistory]);

  // Selected item
  const selectedItem = useMemo(() => {
    if (!selectedId) return null;
    if (selectedId.startsWith('live:')) {
      const id = selectedId.replace(/^live:/, '');
      return filteredLive.find((e) => String(e._id) === id) || null;
    }
    return filteredSpots.find((s) => s.id === selectedId) || null;
  }, [selectedId, filteredLive, filteredSpots]);

  const selectedKind = selectedId?.startsWith('live:') ? 'live' : 'idleSpot';

  return (
    <div className="intel-driving-tab intel-idling-tab idl-page">
      {vehicle ? <p className="idl-filter-note">Idling for {vehicle}</p> : null}
      {driver ? (
        <p className="idl-filter-note" role="status">
          Idling for the selected driver · only events with a recorded driver or an assignment
          covering the whole idle are included.
        </p>
      ) : null}
      {subView === 'map' ? (
        <IdlingPeriodRead
          live={filteredLive}
          history={filteredHistory}
          open={openInPeriod}
          loading={loading}
          errors={errors}
          truncated={truncated}
          limitMin={idleSetting?.idleThresholdMin ?? null}
          onLive={() => {
            setView('live', { idleSubview: null });
          }}
          onHistory={() => {
            setView('spots', { idleSubview: null });
          }}
        />
      ) : null}
      <div className="idl-viewbar">
        <IntelligenceViewSwitcher label="Idling views">
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'map'}
            className="intel-segment"
            onClick={() => setSubView('map')}
          >
            <MapPin size={14} aria-hidden="true" />
            Live & spots map
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'instances'}
            className="intel-segment"
            onClick={() => setSubView('instances')}
          >
            <Timer size={14} aria-hidden="true" />
            Idle moments log
          </button>
        </IntelligenceViewSwitcher>
        {subView === 'instances' ? (
          <label className="idl-short-toggle">
            <input
              type="checkbox"
              aria-label="Include short stops"
              checked={idleShort === '1'}
              onChange={(e) => setIdleShort(e.target.checked ? '1' : '')}
            />
            Include short stops
            <small>
              {idleShort === '1'
                ? 'Stops under your idle limit are listed too. They are not counted as excess.'
                : idleSetting?.idleThresholdMin
                  ? `Only stops of ${idleSetting.idleThresholdMin} min or more.`
                  : 'Only stops at or over your idle limit.'}
            </small>
          </label>
        ) : null}
      </div>

      {subView === 'instances' ? (
        <div className="idl-surface idl-surface--pad">
          <InstancesTab
            kind="idle"
            from={from}
            to={to}
            vehicle={vehicle}
            driver={driver}
            includeShort={idleShort === '1'}
          />
        </div>
      ) : (
        <div className="idl-surface">
          <IntelligenceMapWorkspace
            label="Idling map and activity"
            hasDetail={Boolean(selectedItem)}
            loading={loading}
          >
            <div className="ph-side">
              {driver && errors['driver assignments'] ? (
                <div role="alert">
                  <p>
                    Could not load driver assignments. Idling totals for this driver are
                    unavailable.
                  </p>
                  <button type="button" onClick={loadData}>
                    Retry driver idling
                  </button>
                </div>
              ) : (
                <IdlingPanel
                  loading={loading}
                  view={view}
                  onView={setView}
                  live={filteredLive}
                  showSummary={false}
                  liveTotals={liveTotals}
                  spots={filteredSpots}
                  historyTotals={historyTotals}
                  historyLabel={from || to ? 'selected period' : '7 days'}
                  truncated={truncated}
                  idleSetting={idleSetting}
                  errors={errors}
                  selectedId={selectedId}
                  onPickLive={(item) => setSelectedId(`live:${item._id}`)}
                  onPickSpot={(item) => setSelectedId(item.id)}
                />
              )}
            </div>
            <div className="ph-map-wrap">
              <RiskMapCanvas
                key={vehicle || driver || 'fleet'}
                type="idling"
                idleLive={filteredLive}
                idleSpots={filteredSpots}
                selectedId={selectedId}
                onSelect={setSelectedId}
                isDark={isDark}
              />
            </div>
            {selectedItem &&
              (selectedKind === 'live' ? (
                <LiveIdleDetail
                  event={selectedItem}
                  canEdit={false}
                  onClose={() => setSelectedId(null)}
                />
              ) : (
                <IdleSpotDetail
                  spot={selectedItem}
                  canEdit={false}
                  onClose={() => setSelectedId(null)}
                />
              ))}
          </IntelligenceMapWorkspace>
        </div>
      )}
    </div>
  );
}
