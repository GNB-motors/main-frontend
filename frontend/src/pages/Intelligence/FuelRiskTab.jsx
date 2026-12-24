import { formatInr, formatNumber } from '@/utils/redesign/format';
import { formatDateTimeIST } from '../../utils/dateUtils';
import DataTable from '@/components/ui/DataTable';
import IntelligenceDataState from './IntelligenceDataState';
import { IntelligenceViewSwitcher } from './IntelligenceWorkspace.jsx';
import useUrlFilter from '@/hooks/useUrlFilter';
import './reportCardsReference.css';
import './drivingReference.css';
import './intelFuelReference.css';
import '../Vehicle360/panels/overview/referenceOverview.css';
import { useEffect, useMemo } from 'react';
import { useApi } from '../../hooks/useApi';
import DrainCellEvents from './DrainCellEvents';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Droplets, Globe, IndianRupee, MapPin, Table2 } from 'lucide-react';
import { ReportKpis } from '../Reports/reports/ReportFrame';
import { listHotspots, getDrainMap } from '../../services/HotspotService.js';
import { getInbox } from '../../services/AlertInboxService.js';
import { fromHotspot, drainCellsOf, fuelTotals } from '../PlaceHub/model/fuelRisk.js';
import { isFuelIssue } from '../AlertInbox/inboxModel.js';
import InstancesTab from './InstancesTab';
import '../PlaceHub/PlaceHub.css';
import './IntelligencePage.css';

export default function FuelRiskTab({ from, to, vehicle = '', driver = '' }) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [subView, setSubView] = useUrlFilter('fuelSubview', 'map', ['map', 'instances']);
  const [view, setView] = useUrlFilter('fuelView', 'hotspots', ['hotspots', 'drain']);

  const initialHotspot = searchParams.get('hotspot');
  useEffect(() => {
    if (!initialHotspot) return;
    navigate(`/fuel-checks/hotspot/${encodeURIComponent(initialHotspot)}`, {
      replace: true,
      state: { backTo: `${location.pathname}${location.search}` },
    });
  }, [initialHotspot, navigate, location.pathname, location.search]);

  // Default to the org's own fleet hotspots ("Your fleet"), not the network-wide
  // "All" view; the owner cares about their own trucks first.
  const [source, setSource] = useUrlFilter('fuelSource', 'own', ['all', 'network', 'own']);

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

  const shownHotspots = hotspots.filter(
    (hotspot) =>
      source === 'all' ||
      (source === 'network' ? hotspot.provenance === 'network' : hotspot.provenance !== 'network'),
  );
  const sharedCells = Boolean(vehicle && filteredCells.some((cell) => cell.vehicles.length > 1));
  const moneyKnown = !loading && !errors['drain map'] && !sharedCells;
  const hotspotKnown = !loading && !errors['fuel hotspots'];
  const validDate = (value) => value && Number.isFinite(new Date(value).getTime());

  const fuelKpis = [
    {
      key: 'drops',
      label: 'Parked drops',
      value: moneyKnown ? formatNumber(totals.drainEvents) : '—',
      icon: Droplets,
      tone: 'blue',
      hint: sharedCells
        ? 'Some mapped locations include several trucks. A per-truck total is unavailable.'
        : 'Only events with a mapped location',
    },
    {
      key: 'value',
      label: 'Estimated value',
      value: moneyKnown ? formatInr(totals.drainRupees) : '—',
      icon: IndianRupee,
      tone: 'red',
      hint: 'Value reported by the drain API',
    },
    {
      key: 'own',
      label: 'Your hotspots',
      value: hotspotKnown ? formatNumber(totals.active) : '—',
      icon: MapPin,
      tone: 'violet',
      hint: 'Current active locations',
    },
    {
      key: 'network',
      label: 'Network hotspots',
      value: hotspotKnown ? formatNumber(totals.network) : '—',
      icon: Globe,
      tone: 'teal',
      hint: 'Current shared locations',
    },
  ];

  const hotspotColumns = [
    {
      key: 'name',
      label: 'Location',
      render: (item) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <strong>{item.name}</strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            {item.provenance === 'network'
              ? 'Learned across the network'
              : item.provenance === 'own-manual'
                ? 'Marked by your team'
                : 'Learned from your fleet'}
            {item.radiusM ? ` · ${item.radiusM} m circle` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Type',
      render: (item) =>
        item.category === 'UNAUTHORISED_REFUEL' ? 'Refuels at unapproved pumps' : 'Fuel drops',
    },
    {
      key: 'incidentCount',
      label: 'Incidents',
      align: 'right',
      render: (item) => <strong>{formatNumber(item.incidentCount)}</strong>,
    },
    {
      key: 'lastIncidentAt',
      label: 'Last incident',
      align: 'right',
      render: (item) =>
        validDate(item.lastIncidentAt) ? formatDateTimeIST(item.lastIncidentAt) : '—',
    },
  ];

  const drainColumns = [
    {
      key: 'vehicles',
      label: 'Location / Vehicles',
      render: (item) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <strong className="ph-mono">{item.vehicles.join(', ') || 'Vehicle not specified'}</strong>
          {item.lat != null && item.lng != null ? (
            <span style={{ fontSize: 12, color: '#64748b' }}>
              {item.lat.toFixed(5)}, {item.lng.toFixed(5)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'litres',
      label: 'Fuel dropped',
      align: 'right',
      render: (item) => `${formatNumber(item.litres)} L`,
    },
    {
      key: 'events',
      label: 'Occurrences',
      align: 'right',
      render: (item) => `${formatNumber(item.events)} events`,
    },
    {
      key: 'rupees',
      label: 'Estimated value',
      align: 'right',
      render: (item) => (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <strong>{formatInr(item.rupees)}</strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>
            {formatNumber(item.litres)} L · {item.events} events
          </span>
        </div>
      ),
    },
  ];

  return (
    <div className="intel-driving-tab intel-idling-tab">
      <div className="rpt" style={{ minHeight: 'auto', padding: 0, background: 'transparent' }}>
        <ReportKpis items={fuelKpis} />
      </div>
      <div className="intel-fuel-scope-note" role="region" aria-label="Fuel source comparison">
        Mapped drops count events in the selected period that have a recorded position. Alert Inbox
        counts open fuel reports across its current queue, including reports without a mapped
        position and reports outside this date range. The inbox count is also not filtered by the
        selected truck or driver. These counts have different scopes and should not be read as
        matching totals.{' '}
        {inboxRead.loading
          ? ' Loading open fuel-report count…'
          : inboxRead.error
            ? ' Open fuel-report count is unavailable.'
            : ` Alert Inbox currently has ${formatNumber(openFuelReports)} open fuel reports.`}{' '}
        <Link
          to="/alert-inbox?inboxTopic=fuel"
          style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'underline' }}
        >
          Open fuel reports
        </Link>
        {inboxRead.error ? (
          <button type="button" onClick={inboxRead.refetch}>
            Retry inbox count
          </button>
        ) : null}
      </div>

      <IntelligenceViewSwitcher label="Fuel views">
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'map'}
          className="intel-segment"
          onClick={() => setSubView('map')}
        >
          <Table2 size={14} aria-hidden="true" />
          Hotspots &amp; parked drops
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'instances'}
          className="intel-segment"
          onClick={() => setSubView('instances')}
        >
          <Droplets size={14} aria-hidden="true" />
          Unexplained fuel drops log
        </button>
      </IntelligenceViewSwitcher>

      {subView === 'instances' && logCell ? (
        <DrainCellEvents
          cell={logCell}
          onClear={() => setSubView('instances', { fuelCell: null })}
        />
      ) : subView === 'instances' ? (
        <InstancesTab
          kind="fuel_unexplained"
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
        />
      ) : (
        <section aria-label="Fuel risk table and activity" aria-busy={loading}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div className="ph-seg" role="group" aria-label="Fuel map layers">
              <button
                type="button"
                aria-pressed={view === 'hotspots'}
                className={`ph-seg-btn${view === 'hotspots' ? ' is-on' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => setView('hotspots')}
              >
                Hotspots
                <span className="ph-seg-count">{hotspots.length}</span>
              </button>
              <button
                type="button"
                aria-pressed={view === 'drain'}
                className={`ph-seg-btn${view === 'drain' ? ' is-on' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => setView('drain')}
              >
                Parked drops
                <span className="ph-seg-count">{filteredCells.length}</span>
              </button>
            </div>
            {view === 'hotspots' ? (
              <div
                className="ph-chips"
                role="group"
                aria-label="Hotspot source"
                style={{ display: 'flex', alignItems: 'center', gap: 8 }}
              >
                {[
                  ['all', 'All'],
                  ['own', 'Your fleet'],
                  ['network', 'Network'],
                ].map(([key, label]) => {
                  const active = source === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      aria-pressed={active}
                      className={`ph-chip${active ? ' is-on' : ''}`}
                      onClick={() => setSource(key)}
                      style={{
                        padding: '7px 14px',
                        borderRadius: 10,
                        border: `1px solid ${active ? '#2563eb' : '#dce1e8'}`,
                        background: active ? '#eff6ff' : '#ffffff',
                        color: active ? '#1d4ed8' : '#475569',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <IntelligenceDataState
            loading={loading}
            loadingVariant="table"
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
            what="Fuel risk records"
            onRetry={loadData}
          >
            <div
              className="rpt"
              style={{ minHeight: 'auto', padding: 0, background: 'transparent' }}
            >
              <DataTable
                columns={view === 'hotspots' ? hotspotColumns : drainColumns}
                rows={view === 'hotspots' ? shownHotspots : filteredCells}
                rowKey={(item) => item.id}
                showing={view === 'hotspots' ? shownHotspots.length : filteredCells.length}
                total={view === 'hotspots' ? shownHotspots.length : filteredCells.length}
                onRowClick={(item) => {
                  if (view === 'hotspots') {
                    navigate(`/fuel-checks/hotspot/${encodeURIComponent(item.sourceId)}`, {
                      state: { backTo: `${location.pathname}${location.search}` },
                    });
                  } else {
                    setSubView('instances', { fuelCell: item.id });
                  }
                }}
              />
            </div>
          </IntelligenceDataState>

          <p className="ph-note" style={{ marginTop: 10 }}>
            {drainMap?.disclaimer ||
              'Hotspots and sensor drops indicate records to review; they do not confirm theft.'}
          </p>
        </section>
      )}
    </div>
  );
}
