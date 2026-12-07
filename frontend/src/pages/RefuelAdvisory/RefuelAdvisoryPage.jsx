import { useEffect, useMemo, useState } from 'react';
import DesignPage from '../../components/ui/DesignPage';
import EnterprisePagination from '../../components/ui/EnterprisePagination';
import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import OpsCard from '../TripOps/shared/OpsCard';
import OpsStat from '../TripOps/shared/OpsStat';
import OpsPill from '../TripOps/shared/OpsPill';
import OpsError from '../TripOps/shared/OpsError';
import DataTable from '../../components/ui/DataTable';
import { useApi } from '../../hooks/useApi';
import { RefuelAdvisoryService } from './RefuelAdvisoryService';
import { refuelAdvisoryResponseSchema } from '../../schemas/refuelAdvisory.schema';
import { formatInrCompact, formatNum, isKnownNumber, timeAgo } from '../../utils/formatters';
import '../../components/learning/reviewSurfaces.css';
import '../TripOps/shared/tripOps.css';

const STATUS = {
  CRITICAL: { label: 'Refuel now', tone: 'bad' },
  REFUEL_SOON: { label: 'Refuel soon', tone: 'warn' },
  OK: { label: 'OK', tone: 'ok' },
};

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'CRITICAL', label: 'Critical' },
  { key: 'REFUEL_SOON', label: 'Refuel soon' },
];

const num = (v, suffix = '') => (isKnownNumber(v) ? `${formatNum(v)}${suffix}` : '—');

/** The server's cap; it serves 200 unless asked, so ask for the whole fleet. */
const ADVISORY_LIMIT = 500;

export default function RefuelAdvisoryPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const { data, loading, error, refetch } = useApi(
    (signal) =>
      RefuelAdvisoryService.getAdvisories(
        statusFilter ? { status: statusFilter, limit: ADVISORY_LIMIT } : { limit: ADVISORY_LIMIT },
        signal,
      ).then((d) => refuelAdvisoryResponseSchema.parse(d)),
    [statusFilter],
    { scopeKey: statusFilter || 'all' },
  );

  const advisories = useMemo(() => data?.advisories ?? [], [data]);
  const summary = data?.summary ?? {};

  // The list arrives whole, so pages are sliced here; a new filter or page size starts at page 1.
  const total = advisories.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    setPage(1);
  }, [statusFilter, pageSize]);
  const pageRows = useMemo(
    () => advisories.slice((page - 1) * pageSize, page * pageSize),
    [advisories, page, pageSize],
  );

  const columns = [
    {
      key: 'registrationNumber',
      label: 'Vehicle',
      render: (a) => a.registrationNumber || 'Unknown',
    },
    { key: 'pctFull', label: 'Tank', align: 'right', render: (a) => num(a.pctFull, '%') },
    {
      key: 'estimatedRangeKm',
      label: 'Range left',
      align: 'right',
      render: (a) => num(a.estimatedRangeKm, ' km'),
    },
    {
      key: 'status',
      label: 'Status',
      render: (a) => {
        const s = STATUS[a.status] || STATUS.OK;
        return <OpsPill tone={s.tone}>{s.label}</OpsPill>;
      },
    },
    {
      key: 'litresToFull',
      label: 'To full',
      align: 'right',
      render: (a) => num(a.litresToFull, ' L'),
    },
    {
      key: 'estimatedFillCostInr',
      label: 'Fill ₹',
      align: 'right',
      render: (a) =>
        isKnownNumber(a.estimatedFillCostInr) ? formatInrCompact(a.estimatedFillCostInr) : '—',
    },
    {
      key: 'lastReadingAt',
      label: 'Last reading',
      render: (a) => (a.lastReadingAt ? timeAgo(a.lastReadingAt) : 'Not on record'),
    },
  ];

  return (
    <div className="cluster-page ir-surface">
      <DesignPage
        title="Refuel Advisory"
        subtitle="Estimated range left per truck — tank level × recent efficiency — and which need refuelling soon."
      >
        <PanelErrorBoundary name="refuel-advisory">
          <div className="ir-stack">
            {error && !data ? (
              <OpsError error={error} onRetry={refetch} />
            ) : (
              <>
                <div className="tops-stats" style={{ '--tops-cols': 2 }}>
                  <OpsStat
                    label="Critical"
                    figure={num(summary.CRITICAL)}
                    qualifier="refuel now"
                    unknown={!isKnownNumber(summary.CRITICAL)}
                    bad={isKnownNumber(summary.CRITICAL) && summary.CRITICAL > 0}
                    note="Trucks whose estimated range is below the safe threshold."
                  />
                  <OpsStat
                    label="Refuel soon"
                    figure={num(summary.REFUEL_SOON)}
                    qualifier="plan a fill"
                    unknown={!isKnownNumber(summary.REFUEL_SOON)}
                    note="Trucks getting close to the threshold — schedule a fill on the next stop."
                  />
                </div>
                <OpsCard
                  flush
                  title="By vehicle"
                  subtitle="Range is tank level times recent km/L, so a stale reading gives a rough figure."
                >
                  <DataTable
                    className="ui-design tops-data-table refuel-advisory-table"
                    toolbarLead={
                      <div className="tops-segment" role="group" aria-label="Status">
                        {FILTERS.map((f) => (
                          <button
                            key={f.key || 'all'}
                            type="button"
                            aria-pressed={statusFilter === f.key}
                            onClick={() => setStatusFilter(f.key)}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    }
                    columns={columns}
                    rows={pageRows}
                    rowKey={(a) => a._id || a.registrationNumber}
                    loading={loading}
                    error={error && !data ? error : null}
                    onRetry={refetch}
                    total={total}
                    pagination={
                      total > 0 ? (
                        <EnterprisePagination
                          page={page}
                          totalPages={totalPages}
                          totalItems={total}
                          pageSize={pageSize}
                          onPageChange={setPage}
                          onPageSizeChange={setPageSize}
                        />
                      ) : null
                    }
                    emptyTitle={statusFilter ? 'No trucks in this status' : 'No advisories yet'}
                    emptyHint={
                      statusFilter
                        ? 'No truck matches this filter right now.'
                        : 'An advisory appears once a truck has a recent tank reading and some efficiency history.'
                    }
                  />
                </OpsCard>
              </>
            )}
          </div>
        </PanelErrorBoundary>
      </DesignPage>
    </div>
  );
}
