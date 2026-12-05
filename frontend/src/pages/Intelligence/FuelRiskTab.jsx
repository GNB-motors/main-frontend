import { formatInr, formatNumber } from '@/utils/redesign/format';
import { formatDateTimeIST } from '../../utils/dateUtils';
import IntelligenceDataState from './IntelligenceDataState';
import useUrlFilter from '@/hooks/useUrlFilter';
import './intelFuelReference.css';
import '../Vehicle360/panels/overview/referenceOverview.css';
import { useMemo, useState } from 'react';
import { useApi } from '../../hooks/useApi';
import DrainCellEvents from './DrainCellEvents';
import { Link, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { listHotspots, getDrainMap } from '../../services/HotspotService.js';
import { getInbox } from '../../services/AlertInboxService.js';
import { fromHotspot, drainCellsOf, fuelTotals } from '../PlaceHub/model/fuelRisk.js';
import { isFuelIssue } from '../AlertInbox/inboxModel.js';
import InstancesTab from './InstancesTab';
import HotspotIncidents from './HotspotIncidents';
import RiskMapCanvas from './RiskMapCanvas';
import '../PlaceHub/PlaceHub.css';
import './IntelligencePage.css';

export default function FuelRiskTab({ from, to, vehicle = '', driver = '' }) {
  const [searchParams] = useSearchParams();
  const [subView, setSubView] = useUrlFilter('fuelSubview', 'map', ['map', 'instances']);
  const [view, setView] = useUrlFilter('fuelView', 'hotspots', ['hotspots', 'drain']);

  // Pre-select hotspot if deep linked from alert inbox
  const initialHotspot = searchParams.get('hotspot');
  const [selectedId, setSelectedId] = useState(() =>
    initialHotspot ? `hotspot:${initialHotspot}` : null,
  );

  const [source, setSource] = useUrlFilter('fuelSource', 'all', ['all', 'network', 'own']);
  const hotspotRead = useApi((signal) => listHotspots({ signal }), []);
  const mapScope = JSON.stringify([from, to, vehicle, driver]);
  const mapRead = useApi(
    (signal) => getDrainMap({ from, to, vehicle, driver, signal }),
    [mapScope],
    { scopeKey: mapScope },
  );
  // The open inbox is a work queue, not a date-window event feed. Read it
  // separately so the page can explain why its count differs from mapped drops.
  const inboxRead = useApi((signal) => getInbox({ status: 'ALL', signal }), [], {
    scopeKey: 'fuel-inbox-reconciliation',
  });
  const hotspots = (hotspotRead.data || []).map(fromHotspot);
  const drainMap = mapRead.data;
  const loading = hotspotRead.loading || mapRead.loading;
  const errors = { 'fuel hotspots': hotspotRead.error, 'drain map': mapRead.error };
  const loadData = () => {
    hotspotRead.refetch();
    mapRead.refetch();
  };
  const filteredCells = drainCellsOf(drainMap);
  const openFuelReports = (inboxRead.data?.items || []).filter(
    (item) => item.status === 'OPEN' && isFuelIssue(item),
  ).length;
  const logCell = filteredCells.find((c) => c.id === searchParams.get('fuelCell'));

  const totals = useMemo(() => fuelTotals(hotspots, filteredCells), [hotspots, filteredCells]);

  // Selected item
  const selectedItem = useMemo(() => {
    if (!selectedId) return null;
    if (selectedId.startsWith('hotspot:')) {
      return (
        hotspots.find(
          (h) => h.id === selectedId || h.sourceId === selectedId.replace(/^hotspot:/, ''),
        ) || null
      );
    }
    return filteredCells.find((c) => c.id === selectedId) || null;
  }, [selectedId, hotspots, filteredCells]);

  const selectedKind = selectedId?.startsWith('hotspot:') ? 'hotspot' : 'drain';

  const shownHotspots = hotspots.filter(
    (hotspot) =>
      source === 'all' ||
      (source === 'network' ? hotspot.provenance === 'network' : hotspot.provenance !== 'network'),
  );
  const sharedCells = Boolean(vehicle && filteredCells.some((cell) => cell.vehicles.length > 1));
  const moneyKnown = !loading && !errors['drain map'] && !sharedCells;
  const hotspotKnown = !loading && !errors['fuel hotspots'];
  const validDate = (value) => value && Number.isFinite(new Date(value).getTime());
  const selectedTitle =
    selectedKind === 'hotspot'
      ? selectedItem?.name
      : selectedItem?.vehicles?.join(', ') || 'Parked fuel drops';
  return (
    <div className="intel-fuel-tab intel-fuel-reference">
      <section className="intel-fuel-briefing" aria-label="Fuel checks briefing">
        <div className="intel-fuel-brief-copy">
          <span>✧ Period read</span>
          <p>
            {moneyKnown ? (
              <>
                <button
                  onClick={() => {
                    setView('drain', { fuelSubview: null });
                  }}
                >
                  {formatNumber(totals.drainEvents)} parked fuel-drop events
                </button>{' '}
                with mapped locations were returned for this period
                {totals.drainRupees > 0
                  ? `, with an estimated value of ${formatInr(totals.drainRupees)}`
                  : ''}
                .{' '}
              </>
            ) : sharedCells ? (
              'Some mapped locations include several trucks. A per-truck total is unavailable. '
            ) : (
              'Parked fuel-drop totals are unavailable. '
            )}
            {hotspotKnown
              ? `${totals.active} active hotspots are marked or learned from your fleet; ${totals.network} are network hotspots.`
              : 'Hotspot records are unavailable.'}
          </p>
          <div className="intel-fuel-scope-note" role="region" aria-label="Fuel source comparison">
            Mapped drops count events in the selected period that have a recorded position. Alert
            Inbox counts open fuel reports across its current queue, including reports without a
            mapped position and reports outside this date range. The inbox count is also not
            filtered by the selected truck or driver. These counts have different scopes and should
            not be read as matching totals.{' '}
            {inboxRead.loading
              ? ' Loading open fuel-report count…'
              : inboxRead.error
                ? ' Open fuel-report count is unavailable.'
                : ` Alert Inbox currently has ${formatNumber(openFuelReports)} open fuel reports.`}{' '}
            <Link to="/alert-inbox?inboxTopic=fuel">Open fuel reports</Link>
            {inboxRead.error ? (
              <button type="button" onClick={inboxRead.refetch}>
                Retry inbox count
              </button>
            ) : null}
          </div>
        </div>
        <div className="intel-fuel-brief-kpis">
          {[
            [
              'Parked drops',
              moneyKnown ? formatNumber(totals.drainEvents) : '—',
              'Only events with a mapped location',
              'drain',
            ],
            [
              'Estimated value',
              moneyKnown ? formatInr(totals.drainRupees) : '—',
              'Value reported by the drain API',
              'drain',
            ],
            [
              'Your hotspots',
              hotspotKnown ? formatNumber(totals.active) : '—',
              'Current active locations',
              'own',
            ],
            [
              'Network hotspots',
              hotspotKnown ? formatNumber(totals.network) : '—',
              'Current shared locations',
              'network',
            ],
          ].map(([label, value, note, target]) => (
            <button
              key={label}
              onClick={() => {
                setView(target === 'drain' ? 'drain' : 'hotspots', {
                  fuelSubview: null,
                  ...(target !== 'drain' ? { fuelSource: target } : {}),
                });
              }}
            >
              <span>{label}</span>
              <strong>{value}</strong>
              <small>{note}</small>
            </button>
          ))}
        </div>
      </section>
      <div className="intel-fuel-display-switch" role="tablist" aria-label="Fuel views">
        <button role="tab" aria-selected={subView === 'map'} onClick={() => setSubView('map')}>
          Risk map &amp; hotspots
        </button>
        <button
          role="tab"
          aria-selected={subView === 'instances'}
          onClick={() => setSubView('instances')}
        >
          Unexplained fuel drops log
        </button>
      </div>
      {subView === 'instances' && logCell ? (
        <DrainCellEvents
          cell={logCell}
          onClear={() => setSubView('instances', { fuelCell: null })}
        />
      ) : subView === 'instances' ? (
        <div className="intel-fuel-log">
          <InstancesTab
            kind="fuel_unexplained"
            from={from}
            to={to}
            vehicle={vehicle}
            driver={driver}
          />
        </div>
      ) : (
        <section
          className="intel-fuel-map-card"
          aria-label="Fuel risk map and activity"
          aria-busy={loading}
        >
          <aside className="intel-fuel-map-sidebar">
            <header>
              <div className="intel-fuel-layer-switch" role="group" aria-label="Fuel map layers">
                <button aria-pressed={view === 'hotspots'} onClick={() => setView('hotspots')}>
                  Hotspots {hotspots.length}
                </button>
                <button aria-pressed={view === 'drain'} onClick={() => setView('drain')}>
                  Parked drops {filteredCells.length}
                </button>
              </div>
              {view === 'hotspots' ? (
                <div className="intel-fuel-source-chips" role="group" aria-label="Hotspot source">
                  {[
                    ['all', 'All'],
                    ['own', 'Your fleet'],
                    ['network', 'Network'],
                  ].map(([key, label]) => (
                    <button key={key} aria-pressed={source === key} onClick={() => setSource(key)}>
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}
            </header>
            <IntelligenceDataState
              loading={loading}
              error={
                view === 'hotspots' && errors['fuel hotspots']
                  ? { message: errors['fuel hotspots'] }
                  : view === 'drain' && errors['drain map']
                    ? { message: errors['drain map'] }
                    : null
              }
              isEmpty={view === 'hotspots' ? !shownHotspots.length : !filteredCells.length}
              emptyMessage={
                view === 'hotspots'
                  ? 'No hotspots returned for this selection.'
                  : 'No parked drops returned for this selection.'
              }
              what="Fuel map records"
              onRetry={loadData}
            >
              <div className="intel-fuel-record-list">
                {view === 'hotspots'
                  ? shownHotspots.map((item) => (
                      <div
                        key={item.id}
                        className="intel-fuel-record-item"
                        // A hotspot picked on the map opens its row in view.
                        ref={(el) =>
                          el && selectedId === item.id && el.scrollIntoView?.({ block: 'nearest' })
                        }
                      >
                        <button
                          aria-pressed={selectedId === item.id}
                          aria-expanded={selectedId === item.id}
                          onClick={() => setSelectedId(selectedId === item.id ? null : item.id)}
                        >
                          <div>
                            <strong>{item.name}</strong>
                            <small>
                              {item.provenance === 'network'
                                ? 'Learned across the network'
                                : item.provenance === 'own-manual'
                                  ? 'Marked by your team'
                                  : 'Learned from your fleet'}
                              {validDate(item.lastIncidentAt)
                                ? ` · ${formatDateTimeIST(item.lastIncidentAt)}`
                                : ''}
                            </small>
                          </div>
                          <span>
                            {item.incidentCount}
                            <small>incidents</small>
                          </span>
                        </button>
                        {selectedId === item.id ? (
                          <div className="intel-fuel-record-detail">
                            <small>
                              {item.category === 'UNAUTHORISED_REFUEL'
                                ? 'Refuels at unapproved pumps'
                                : 'Fuel drops'}
                              {item.radiusM ? ` · ${item.radiusM} m circle` : ''}
                            </small>
                            <HotspotIncidents
                              hotspotId={item.sourceId}
                              onReview={(target) => setSubView('instances', target)}
                            />
                          </div>
                        ) : null}
                      </div>
                    ))
                  : filteredCells.map((item) => (
                      <button
                        key={item.id}
                        aria-pressed={selectedId === item.id}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <div>
                          <strong>{item.vehicles.join(', ') || 'Vehicle not specified'}</strong>
                          <small>
                            {formatNumber(item.litres)} L · {item.events} events
                          </small>
                        </div>
                        <span>
                          {formatInr(item.rupees)}
                          <small>estimated value</small>
                        </span>
                      </button>
                    ))}
              </div>
            </IntelligenceDataState>
            <footer>
              {drainMap?.disclaimer ||
                'Hotspots and sensor drops indicate records to review; they do not confirm theft.'}
            </footer>
          </aside>
          <div className="intel-fuel-map-column">
            <div className="intel-fuel-map-canvas">
              <RiskMapCanvas
                type="fuel"
                hotspots={view === 'hotspots' ? shownHotspots : []}
                drainCells={view === 'drain' ? filteredCells : []}
                selectedId={selectedId}
                onSelect={setSelectedId}
                isDark={false}
              />
            </div>
            {selectedItem && selectedKind !== 'hotspot' ? (
              <section className="intel-fuel-selected" aria-label={selectedTitle}>
                <header>
                  <div>
                    <h3>{selectedTitle}</h3>
                    <small>
                      {selectedItem.lat?.toFixed(3)}, {selectedItem.lng?.toFixed(3)}
                    </small>
                  </div>
                  <button
                    onClick={() => setSelectedId(null)}
                    aria-label="Close selected fuel record"
                  >
                    <X size={14} />
                  </button>
                </header>
                <span className="intel-fuel-source-tag">Reported parked sensor drops</span>
                <p>
                  Review the recorded events and matching fuel receipts before determining a cause.
                </p>
                <div className="intel-fuel-selected-stats">
                  {[
                    ['Events', selectedItem.events],
                    ['Litres', formatNumber(selectedItem.litres)],
                    ['Estimated value', formatInr(selectedItem.rupees)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <small>{label}</small>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
                <button
                  className="intel-fuel-review-log"
                  onClick={() => setSubView('instances', { fuelCell: selectedItem.id })}
                >
                  Review fuel-drop records →
                </button>
              </section>
            ) : null}
          </div>
        </section>
      )}
    </div>
  );
}
