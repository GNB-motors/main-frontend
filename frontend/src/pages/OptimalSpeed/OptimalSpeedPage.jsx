import { useEffect, useMemo, useState } from 'react';
import DesignPage from '../../components/ui/DesignPage';
import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import OpsCard from '../TripOps/shared/OpsCard';
import OpsStat from '../TripOps/shared/OpsStat';
import OpsError from '../TripOps/shared/OpsError';
import DataTable from '../../components/ui/DataTable';
import EnterprisePagination from '../../components/ui/EnterprisePagination';
import { useApi } from '../../hooks/useApi';
import { OptimalSpeedService } from './OptimalSpeedService';
import { optimalSpeedResponseSchema } from '../../schemas/optimalSpeed.schema';
import { formatInrCompact, formatNum, isKnownNumber } from '../../utils/formatters';
import '../../components/learning/reviewSurfaces.css';
import '../TripOps/shared/tripOps.css';

const SORTS = [
  { id: 'savings', label: 'By ₹ opportunity' },
  { id: 'efficiency', label: 'By worst efficiency' },
];

function bandLabel(p) {
  if (!isKnownNumber(p.optimalMinKmh) || !isKnownNumber(p.optimalMaxKmh)) return '—';
  const max = p.optimalMaxKmh >= 999 ? '+' : `–${formatNum(p.optimalMaxKmh)}`;
  return `${formatNum(p.optimalMinKmh)}${max} km/h`;
}

const num = (v, suffix = '') => (isKnownNumber(v) ? `${formatNum(v)}${suffix}` : '—');

export default function OptimalSpeedPage({ embedded = false }) {
  const [sort, setSort] = useState('savings');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const { data, loading, error, refetch } = useApi(
    (signal) =>
      OptimalSpeedService.getProfiles({ sort }, signal).then((d) =>
        optimalSpeedResponseSchema.parse(d),
      ),
    [sort],
    { scopeKey: sort },
  );

  const profiles = useMemo(() => data?.profiles ?? [], [data]);
  const totalSavings = data?.summary?.totalPotentialSavingsInr;

  // The list arrives whole, so pages are sliced on the client. Reset to the
  // first page whenever the sort or page size changes the ordering or length.
  const total = profiles.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    setPage(1);
  }, [sort, pageSize]);
  const pageRows = useMemo(
    () => profiles.slice((page - 1) * pageSize, page * pageSize),
    [profiles, page, pageSize],
  );

  const columns = [
    {
      key: 'registrationNumber',
      label: 'Vehicle',
      render: (p) => p.registrationNumber || 'Unknown',
    },
    { key: 'band', label: 'Optimal band', render: bandLabel },
    {
      key: 'optimalEfficiencyKmpl',
      label: 'Best km/L',
      align: 'right',
      render: (p) => num(p.optimalEfficiencyKmpl),
    },
    {
      key: 'avgSpeedKmh',
      label: 'Avg speed',
      align: 'right',
      render: (p) => num(p.avgSpeedKmh, ' km/h'),
    },
    {
      key: 'avgEfficiencyKmpl',
      label: 'Avg km/L',
      align: 'right',
      render: (p) => num(p.avgEfficiencyKmpl),
    },
    {
      key: 'pctDistanceInOptimalBand',
      label: 'In band',
      align: 'right',
      render: (p) => num(p.pctDistanceInOptimalBand, '%'),
    },
    {
      key: 'potentialSavingsInr',
      label: '₹ opportunity',
      align: 'right',
      render: (p) =>
        isKnownNumber(p.potentialSavingsInr) ? (
          <strong style={{ color: 'var(--ui-bad-ink)', fontWeight: 600 }}>
            {formatInrCompact(p.potentialSavingsInr)}
          </strong>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className={embedded ? 'ir-surface' : 'cluster-page ir-surface'}>
      <DesignPage
        embedded={embedded}
        title="Optimal Speed"
        subtitle="The average-speed band each truck burns the least fuel in, and the ₹ lost running outside it."
      >
        <PanelErrorBoundary name="optimal-speed">
          <div className="ir-stack">
            {error && !data ? (
              <OpsError error={error} onRetry={refetch} />
            ) : (
              <>
                <OpsStat
                  label="₹ opportunity / month"
                  figure={isKnownNumber(totalSavings) ? formatInrCompact(totalSavings) : '—'}
                  qualifier="across the fleet"
                  unknown={!isKnownNumber(totalSavings)}
                  bad={isKnownNumber(totalSavings) && totalSavings > 0}
                  note="What the fleet would save in a month if out-of-band distance ran at each truck's most efficient speed band."
                />
                <OpsCard
                  flush
                  title="By vehicle"
                  subtitle="Each truck's most efficient average-speed band, measured from its own fuel windows."
                >
                  <DataTable
                    className="ui-design tops-data-table optimal-speed-table"
                    toolbarLead={
                      <div className="tops-segment" role="group" aria-label="Sort">
                        {SORTS.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            aria-pressed={sort === s.id}
                            onClick={() => setSort(s.id)}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    }
                    columns={columns}
                    rows={pageRows}
                    rowKey={(p) => p._id || p.registrationNumber}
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
                    emptyTitle="No optimal-speed profiles yet"
                    emptyHint="A profile appears once a truck has a few fuel windows to compare speed bands across."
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
