import React, { useMemo, useState } from 'react';
import { RotateCw, Plus } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import { describeError } from '../../errors/errorMessages';
import FleetDataService from '../../services/FleetDataService';
import ExportButton from '../../components/ui/ExportButton';
import DesignPage from '../../components/ui/DesignPage';
import EnterprisePagination from '../../components/ui/EnterprisePagination';
import { formatLitres, formatNum } from '../../utils/formatters';
import { formatInIST } from '../../utils/dateUtils';
import { STATUS } from './defLedgerStatus';
import { defFreshness, FRESHNESS_LABEL, freshnessBucket } from './defLedgerFormat';
import DefDetailDrawer from './DefDetailDrawer';
import DefLedgerTable from './DefLedgerTable';
import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { bandDeviation } from '@/components/operationalCharts/chartData';
import DefLedgerFilters from './DefLedgerFilters';
import { FleetMetric } from '../../components/ui/FleetWorkspace';
import './DefLedger.css';

const CHIPS = [
  { id: 'all', label: 'All vehicles', match: () => true },
  { id: 'review', label: 'Needs review', match: (v) => v.status === 'FLAGGED' },
  { id: 'heldBack', label: 'Held back', match: (v) => v.alertsSuppressed === true },
  {
    id: 'deficit',
    label: 'Unlogged burn',
    match: (v) => v.status === 'DEFICIT',
    needsClaims: true,
  },
  {
    id: 'dosing',
    label: 'Dosing out of band',
    match: (v) => v.status === 'LOW_DOSING' || v.status === 'HIGH_DOSING',
  },
  { id: 'notAssessed', label: 'Not assessed', match: (v) => v.status === 'NOT_ASSESSED' },
  { id: 'notApplicable', label: 'Not applicable', match: (v) => v.status === 'NOT_APPLICABLE' },
  { id: 'compliant', label: 'In band', match: (v) => v.status === 'COMPLIANT' },
  { id: 'notReported', label: 'DEF not reported', match: (v) => v.status === 'NOT_REPORTED' },
  { id: 'noData', label: 'No telemetry', match: (v) => v.status === 'NO_DATA' },
];

const FRESHNESS_FILTERS = [
  { id: 'all', label: 'All telemetry', match: () => true },
  { id: 'fresh', label: 'Fresh', match: (v) => freshnessBucket(v) === 'fresh' },
  { id: 'stale', label: 'Stale', match: (v) => freshnessBucket(v) === 'stale' },
  { id: 'none', label: 'No telemetry', match: (v) => freshnessBucket(v) === 'none' },
];

const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const sumKey = (list, key) => list.reduce((s, v) => s + (v[key] || 0), 0);

const EXPORT_COLUMNS = [
  { key: 'registrationNumber', label: 'Vehicle' },
  { key: 'claimedAdblueL', label: 'Logged AdBlue (manual, L)', type: 'number' },
  { key: 'telemetryDefL', label: 'DEF burned (L)', type: 'number' },
  { key: 'sensorFillL', label: 'Sensor fills (L)', type: 'number' },
  { key: 'expectedBalanceL', label: 'Balance (L)', type: 'number' },
  { key: 'dosingRatioPct', label: 'DEF % of diesel', type: 'number' },
  { key: 'statusLabel', label: 'Status' },
  { key: 'flagCount', label: 'Flags', type: 'number' },
  { key: 'alertState', label: 'Alert state' },
  { key: 'telemetryAsOf', label: 'Telemetry data as of (IST)' },
  { key: 'freshnessLabel', label: 'Data freshness' },
  { key: 'calculatedAt', label: 'Calculated on (IST)' },
];

export default function DefLedgerPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const source = params.get('source') || '';
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [search, setSearch] = useState('');
  const [chipId, setChipId] = useState('all');
  const [freshId, setFreshId] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [toolbarTarget, setToolbarTarget] = useState(null);

  const { data, loading, error, refetch } = useApi(
    (signal) => FleetDataService.getDefLedger(signal, source ? { source } : {}),
    [source],
    { scopeKey: source },
  );
  // Only the first load shows placeholders; a refresh keeps the numbers on screen.
  const firstLoad = loading && !data;
  // A failed read is not an empty ledger. Say so instead of showing zeros.
  const loadFailed = Boolean(error);
  const loadError = describeError(error);

  const claimsTracked = Boolean(data?.claimsTracked);
  const totals = data?.totals || {};
  const vehicles = useMemo(
    () =>
      (data?.vehicles || []).map((v) => ({
        ...v,
        statusLabel: (STATUS[v.status] || STATUS.NO_DATA).label,
        alertState: v.alertsSuppressed ? 'Held back' : 'Not held back',
        telemetryAsOf: formatInIST(defFreshness(v).asOf, 'D MMM YYYY, h:mm a'),
        freshnessLabel: FRESHNESS_LABEL[defFreshness(v).status],
        calculatedAt: formatInIST(v.lastComputedAt, 'D MMM YYYY, h:mm a'),
      })),
    [data],
  );
  // Stale telemetry stays visible in the table but cannot inflate this KPI.
  const freshVehicles = vehicles.filter((v) => freshnessBucket(v) === 'fresh');
  const freshDefBurnedL = freshVehicles.some((v) => v.telemetryDefL != null)
    ? round1(sumKey(freshVehicles, 'telemetryDefL'))
    : null;
  const currentSelectedVehicle =
    selectedVehicle?.sourceScope === source
      ? vehicles.find((v) => v.registrationNumber === selectedVehicle.registrationNumber) || null
      : null;

  const chips = CHIPS.filter((c) => !c.needsClaims || claimsTracked).map((c) => ({
    ...c,
    count: vehicles.filter(c.match).length,
  }));
  const activeChip = chips.find((c) => c.id === chipId) || chips[0];

  const freshnessFilters = FRESHNESS_FILTERS.map((f) => ({
    ...f,
    count: vehicles.filter(f.match).length,
  }));
  const activeFresh = freshnessFilters.find((f) => f.id === freshId) || freshnessFilters[0];

  const filteredVehicles = useMemo(() => {
    const q = search.toLowerCase().trim();
    return vehicles.filter(
      (v) =>
        activeChip.match(v) &&
        activeFresh.match(v) &&
        (!q || (v.registrationNumber || '').toLowerCase().includes(q)),
    );
  }, [vehicles, search, activeChip, activeFresh]);

  const totalPages = Math.ceil(filteredVehicles.length / pageSize) || 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedVehicles = filteredVehicles.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const changeSource = (value) => {
    setSelectedVehicle(null);
    setPage(1);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('source', value);
        else next.delete('source');
        next.delete('manufacturer');
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  return (
    <>
      <DesignPage
        className="def-ledger"
        title="DEF & AdBlue"
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/def-ledger/log')}
              className="pshell-btn pshell-btn--primary"
            >
              <Plus size={16} /> Log AdBlue
            </button>
            <ExportButton
              rows={filteredVehicles}
              columns={EXPORT_COLUMNS}
              filename="def-ledger-audit"
              disabled={!filteredVehicles.length}
            />
            <button
              type="button"
              onClick={refetch}
              className="pshell-btn"
              title="Refresh ledger"
              aria-label="Refresh ledger"
            >
              <RotateCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
          </>
        }
      >
        {loadFailed ? (
          <div className="def-ledger-alert" role="alert">
            <span>
              {loadError?.title
                ? `${loadError.title} ${loadError.message}`
                : 'The DEF ledger could not be loaded.'}
            </span>
            <button type="button" onClick={refetch} className="def-ledger-alert-retry">
              Retry
            </button>
          </div>
        ) : null}
        <div className="fleet-metrics">
          <FleetMetric
            label="Registered vehicles"
            loading={firstLoad}
            value={loadFailed ? '—' : formatNum(totals.vehicles)}
          />
          <FleetMetric
            label="AdBlue logged"
            loading={firstLoad}
            value={!loadFailed && claimsTracked ? formatLitres(totals.claimedAdblueL) : '—'}
          />
          <FleetMetric
            label="DEF burned"
            title="Fresh telemetry"
            loading={firstLoad}
            value={loadFailed ? '—' : formatLitres(freshDefBurnedL)}
          />
          <FleetMetric
            label="Needs review"
            loading={firstLoad}
            value={loadFailed ? '—' : formatNum(totals.flagged ?? 0)}
            unit="vehicles"
          />
        </div>
        <section className="fleet-workspace" aria-label="DEF ledger">
          <div
            className="fleet-toolbar def-ledger-toolbar"
            ref={setToolbarTarget}
            aria-label="DEF ledger controls"
          />
          <OperationalView
            toolbarTarget={toolbarTarget}
            charts={() => [
              {
                title: 'DEF dosing vs normal band by truck',
                unit: 'pp',
                signed: true,
                positive: 'Above band',
                negative: 'Below band',
                positiveTone: 'bad',
                negativeTone: 'watch',
                note: 'Difference in percentage points from the nearest bound of each truck’s assessed dosing band. Zero is within band.',
                points: filteredVehicles
                  .filter((v) => !['NOT_APPLICABLE', 'NOT_REPORTED', 'NO_DATA'].includes(v.status))
                  .map((v) => ({
                    label: v.registrationNumber,
                    value: bandDeviation(v.dosingRatioPct, v.defBand?.min, v.defBand?.max),
                    details: [
                      ['DEF share', v.dosingRatioPct, '%'],
                      ['Normal band', v.defBand ? `${v.defBand.min}–${v.defBand.max}%` : null],
                    ],
                    onSelect: () => setSelectedVehicle({ ...v, sourceScope: source }),
                  })),
              },
              {
                title: 'Recorded DEF burned by truck',
                unit: 'L',
                note: 'Totals follow each truck?s telemetry coverage window. Select a truck for its dates and details.',
                points: filteredVehicles.map((v) => ({
                  label: v.registrationNumber,
                  value: v.telemetryDefL,
                  onSelect: () => setSelectedVehicle({ ...v, sourceScope: source }),
                })),
              },
            ]}
            loading={firstLoad}
            error={error}
            onRetry={refetch}
            toolbar={
              <DefLedgerFilters
                loading={firstLoad}
                source={source}
                sources={data?.sources || []}
                onSourceChange={changeSource}
                status={chipId}
                statuses={chips}
                onStatusChange={(value) => {
                  setChipId(value);
                  setPage(1);
                }}
                freshness={freshId}
                freshnessOptions={freshnessFilters}
                onFreshnessChange={(value) => {
                  setFreshId(value);
                  setPage(1);
                }}
                search={search}
                onSearchChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
              />
            }
          >
            <DefLedgerTable
              toolbarTarget={toolbarTarget}
              rows={paginatedVehicles}
              loading={firstLoad}
              loadFailed={loadFailed}
              total={filteredVehicles.length}
              onOpenVehicle={(vehicle) => setSelectedVehicle({ ...vehicle, sourceScope: source })}
              onLog={(vehicleId) => navigate(`/def-ledger/log?vehicleId=${vehicleId}`)}
              pagination={
                <EnterprisePagination
                  page={currentPage}
                  totalPages={totalPages}
                  totalItems={filteredVehicles.length}
                  pageSize={pageSize}
                  pageSizeOptions={[15, 25, 50, 100]}
                  onPageChange={setPage}
                  onPageSizeChange={(value) => {
                    setPageSize(value);
                    setPage(1);
                  }}
                />
              }
            />
          </OperationalView>
        </section>
      </DesignPage>
      <DefDetailDrawer vehicle={currentSelectedVehicle} onClose={() => setSelectedVehicle(null)} />
    </>
  );
}
