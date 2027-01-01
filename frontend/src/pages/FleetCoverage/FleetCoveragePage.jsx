import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import useApi from '../../hooks/useApi';
import FleetDataService from '../../services/FleetDataService';
import EmptyState from '../../components/cluster/EmptyState';
import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import PageShell from '../../components/ui/PageShell';
import FilterBar from '../../components/ui/FilterBar';
import { formatNum } from '../../utils/formatters';
import { RECONNECT_PATH } from '../../utils/redesign/links';
import { getUserRole } from '../../utils/session.js';
import CoverageTabs from './CoverageTabs.jsx';
import CoverageTiles from './CoverageTiles.jsx';
import NotSendingPanel from './NotSendingPanel.jsx';
import TruckCoverageTable from './TruckCoverageTable.jsx';
import {
  coverageNumbers,
  filterChips,
  filterTrucks,
  leftOutCount,
  toggleFilter,
  trucksOf,
} from './coverageModel.js';
import { ADD_TO_FLEET_ROLES } from './fleetCoverageActions.js';
import { silentCount } from './notSendingLogic.js';

const LOADING_ROWS = ['a', 'b', 'c', 'd', 'e'];

function LoadFailed({ title, onRetry }) {
  return (
    <div className="cluster-panel">
      <EmptyState
        title={title}
        hint="Check your connection and try again."
        action={
          <button type="button" className="pshell-btn" onClick={() => onRetry()}>
            Try again
          </button>
        }
      />
    </div>
  );
}

function CoverageSkeleton({ tiles = true }) {
  return (
    <>
      {tiles ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {LOADING_ROWS.map((row) => (
            <div key={row} className="cluster-inset h-20 animate-pulse" />
          ))}
        </div>
      ) : null}
      <div className="cluster-panel mt-4 flex flex-col gap-2 p-4">
        {LOADING_ROWS.map((row) => (
          <div key={row} className="cluster-inset h-10 animate-pulse" />
        ))}
      </div>
    </>
  );
}

function NotSending({ request }) {
  if (request.data) return <NotSendingPanel signal={request.data} />;
  if (request.loading) return <CoverageSkeleton tiles={false} />;
  return <LoadFailed title="This list could not be loaded" onRetry={request.refetch} />;
}

export default function FleetCoveragePage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Reached from Settings (or Vehicle 360) → go back there. Opened cold from a
  // bookmark/refresh there is no in-app history, so fall back to Settings,
  // where this page's entry point lives.
  const goBack = () =>
    location.key !== 'default' ? navigate(-1) : navigate('/settings?section=fleet-data');
  const { data, loading, error, refetch } = useApi(
    (signal) => FleetDataService.getFleetCoverage(signal),
    [],
  );
  const silent = useApi((signal) => FleetDataService.getFleetSignal(signal), []);
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState([]);
  const [activeTab, setActiveTab] = useState('trucks');

  const trucks = useMemo(() => trucksOf(data), [data]);
  const chips = useMemo(() => filterChips(trucks), [trucks]);
  // Adding the last truck of a filter takes its chip away, so its choice goes too.
  const chosen = filters.filter((key) => chips.some((chip) => chip.key === key));
  const shown = filterTrucks(trucks, { q, filters: chosen });
  const activeFilters = chosen.length + (q.trim() ? 1 : 0);
  const filterLabels = [
    ...chips.filter((chip) => chosen.includes(chip.key)).map((chip) => chip.label),
    ...(q.trim() ? [`Search: ${q.trim()}`] : []),
  ].join(', ');
  const leftOut = leftOutCount(data);

  let content;
  if (loading && !data) {
    content = <CoverageSkeleton />;
  } else if (error && !data) {
    content = <LoadFailed title="Fleet coverage could not be loaded" onRetry={refetch} />;
  } else if (trucks.length === 0) {
    content = (
      <div className="cluster-panel">
        <EmptyState
          title="No trucks yet"
          hint="Connect a GPS account and the trucks it lists appear here, ready to add to your fleet."
          action={
            <Link to={RECONNECT_PATH} className="pshell-btn pshell-btn--primary">
              Connect a GPS account
            </Link>
          }
        />
      </div>
    );
  } else {
    content = (
      <>
        <CoverageTiles numbers={coverageNumbers(data)} />
        <div className="mt-6 space-y-4">
          <CoverageTabs
            tabs={[
              { key: 'trucks', label: 'All trucks', count: trucks.length },
              { key: 'silent', label: 'Trucks not sending', count: silentCount(silent.data?.rows) },
            ]}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
          {activeTab === 'silent' ? (
            <NotSending request={silent} />
          ) : (
            <TruckCoverageTable
              trucks={trucks}
              shown={shown}
              activeFilters={activeFilters}
              filterLabels={filterLabels}
              canAdd={ADD_TO_FLEET_ROLES.includes(getUserRole())}
              onAdded={refetch}
            />
          )}
          {leftOut > 0 ? (
            <p className="text-dim text-xs">
              {formatNum(leftOut)} old {leftOut === 1 ? 'record is' : 'records are'} not counted:
              the GPS account has not listed {leftOut === 1 ? 'that truck' : 'those trucks'} for 7
              days, or it was disconnected.
            </p>
          ) : null}
        </div>
      </>
    );
  }

  return (
    <PageShell
      className="cluster-page"
      title={
        <span className="inline-flex items-center gap-2.5">
          <button
            type="button"
            onClick={goBack}
            className="cluster-inset inline-flex items-center justify-center rounded-lg p-1.5 text-xs transition hover:opacity-75"
            style={{ color: 'var(--cluster-text-dim)' }}
            title="Go back"
            aria-label="Go back"
          >
            <ArrowLeft size={16} />
          </button>
          <span>Fleet coverage</span>
        </span>
      }
      subtitle="The trucks your GPS accounts list, compared with the trucks in your fleet."
      filters={
        activeTab === 'trucks' && trucks.length > 0 ? (
          <FilterBar
            searchValue={q}
            onSearchChange={setQ}
            searchPlaceholder="Search plate, VIN, model or make…"
            chips={chips}
            selectedKeys={chosen}
            onToggleChip={(key) => setFilters(toggleFilter(chosen, key))}
            activeCount={activeFilters}
            onClear={() => {
              setQ('');
              setFilters([]);
            }}
          />
        ) : null
      }
    >
      <PanelErrorBoundary name="fleet-coverage">{content}</PanelErrorBoundary>
    </PageShell>
  );
}
