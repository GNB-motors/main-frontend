import { formatIstDate } from '../../../utils/redesign/format';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import EnterprisePagination from '../../../components/ui/EnterprisePagination';
import StatusChip from '../../../components/ui/StatusChip';
import { useApi } from '../../../hooks/useApi';
import { humanDate, rangeToParams } from '../mileageDates';
import { formatINR, formatKm, formatLitres } from '../../../utils/formatters';
import { MileageApi } from '../mileageApi';
import { mapIntervalRow, mileageBand, isPlausibleKmPerL } from '../cycleRows';
import FuelCyclesList from './FuelCyclesList';
import { Skeleton } from '../../../components/ui/skeleton';
import ErrorCard from '../../../components/redesign/ErrorCard';
import InfoTip from './InfoTip';

const between = (a, b) => `${a ? humanDate(a) : '—'} → ${b ? humanDate(b) : '—'}`;

const COLUMNS = [
  {
    key: 'truck',
    label: 'Truck',
    render: (r) => (
      <>
        <span className="mhub-plate">{r.vehicleNo || '—'}</span>
        <span className="mhub-sub">{r.model || ' '}</span>
      </>
    ),
  },
  {
    key: 'between',
    label: 'Between fills',
    render: (r) => <span className="num">{between(r.startDate, r.endDate)}</span>,
  },
  {
    key: 'km',
    label: 'Distance',
    align: 'right',
    render: (r) => <span className="mhub-litres">{formatKm(r.distanceKm)}</span>,
  },
  {
    key: 'fuel',
    label: 'Diesel',
    align: 'right',
    render: (r) => <span className="mhub-litres">{formatLitres(r.fuelL, { decimals: 0 })}</span>,
  },
  {
    key: 'mileage',
    label: 'Mileage',
    render: (r) => (
      <span className="mhub-cell">
        <span className="mhub-litres">
          {r.kmPerL != null ? `${r.kmPerL.toFixed(2)} km/L` : '—'}
        </span>
        {r.kmPerL != null && !isPlausibleKmPerL(r.kmPerL) ? (
          <span
            className="mhub-excluded"
            title="Outside 0.8–8 km/L, so this round is left out of the average. Usually a wrong odometer on a bill or a fill marked full that was not."
          >
            Excluded · check the bill
          </span>
        ) : (
          <StatusChip group="mileageBand" value={mileageBand(r.kmPerL)} fallback="" />
        )}
        <InfoTip
          explanation={{
            title: 'Mileage for this round',
            text: 'Km on the odometer between the two full-tank fills, divided by all diesel put in between (the closing full tank plus any top-ups).',
            lines: [
              ['Odometer', `${formatKm(r.startOdo)} → ${formatKm(r.endOdo)}`],
              ['Distance', formatKm(r.distanceKm)],
              ['Diesel put in', formatLitres(r.fuelL)],
            ],
          }}
        />
      </span>
    ),
  },
  {
    key: 'cost',
    label: 'Cost',
    align: 'right',
    render: (r) => <span className="num">{formatINR(r.cost)}</span>,
  },
  {
    key: 'check',
    label: 'Tracker check',
    render: (r) => <StatusChip group="trackerCheck" value={r.check} />,
  },
];

function IntervalCycles({ searchQuery = '', range, toolbarTarget = null }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const scopeKey = JSON.stringify([range.manufacturer, range.from, range.to, searchQuery]);
  const [searchedScope, setSearchedScope] = useState(scopeKey);
  if (searchedScope !== scopeKey) {
    setSearchedScope(scopeKey);
    setPage(1);
  }

  const { data, loading, error, refetch } = useApi(
    (signal) =>
      MileageApi.intervals(
        {
          ...rangeToParams(range),
          page,
          limit: pageSize,
          status: 'COMPLETED',
          compact: true,
          search: searchQuery || undefined,
        },
        signal,
      ),
    [range.manufacturer, range.from, range.to, page, pageSize, searchQuery],
    { scopeKey },
  );
  const rows = (data?.data || []).map(mapIntervalRow);
  const total = data?.meta?.total ?? rows.length;

  return (
    <div className="mhub">
      <p className="mhub-footnote">
        Rounds completed in the selected dates (IST). A round may start earlier; its full distance
        and diesel are included.
      </p>
      <OperationalTable
        toolbarTarget={toolbarTarget}
        pagedChart
        charts={() => [
          {
            title: 'Mileage by completed fill-to-fill cycle',
            unit: 'km/L',
            note: 'Cycles on the current page, with closing dates.',
            points: rows.map((row) => ({
              id: row.id,
              label: `${row.vehicleNo || 'Truck'} · ${formatIstDate(row.endDate)}`,
              value: row.kmPerL,
              details: [
                ['Distance', row.distanceKm, 'km'],
                ['Diesel used', row.fuelL, 'L'],
              ],
              onSelect: () => navigate(`/mileage-tracking/${row.id}`),
            })),
          },
        ]}
        columns={COLUMNS}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading && !data}
        error={error}
        onRetry={refetch}
        showing={rows.length}
        total={total}
        onRowClick={(r) => navigate(`/mileage-tracking/${r.id}`)}
        emptyTitle="No full-tank rounds completed in these dates"
        emptyHint="Pick a wider date range. A round closes at the next full-tank fill."
        pagination={
          <EnterprisePagination
            page={page}
            totalPages={data?.meta?.totalPages || 1}
            totalItems={total}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        }
      />
    </div>
  );
}

/**
 * Bill-based rounds for orgs that upload bills (GNB). An org whose bills come
 * in the OIL REPORT register has none, so it gets the register's rounds from
 * /api/reports/fuel-cycles instead (autoTrips flag, OWNER/MANAGER).
 */
export default function CompletedCyclesSubtab({
  range,
  searchQuery = '',
  fuelCyclesAllowed = false,
  toolbarTarget = null,
}) {
  const probe = useApi(
    // Source detection only: an org with bill-based cycles outside this
    // window must still get an empty dated interval list, not switch sources.
    (signal) =>
      MileageApi.intervals(
        {
          ...(range.manufacturer ? { manufacturer: range.manufacturer } : {}),
          probe: true,
          status: 'COMPLETED',
        },
        signal,
      ),
    [range.manufacturer],
    { enabled: fuelCyclesAllowed, scopeKey: range.manufacturer || 'ALL' },
  );
  let source = 'intervals';
  if (fuelCyclesAllowed) {
    if (probe.error) {
      return (
        <ErrorCard
          title="Could not load full-tank rounds"
          error={probe.error}
          onRetry={probe.refetch}
        />
      );
    }
    if (probe.loading && !probe.data) {
      return (
        <div className="mhub-table-skeleton" role="status" aria-label="Loading full-tank rounds">
          <span className="sr-only">Loading…</span>
          {[0, 1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-10 w-full" />
          ))}
        </div>
      );
    }
    source = probe.data?.meta?.total > 0 ? 'intervals' : 'fuelCycles';
  }
  return source === 'fuelCycles' ? (
    <FuelCyclesList range={range} searchQuery={searchQuery} toolbarTarget={toolbarTarget} />
  ) : (
    <IntervalCycles range={range} searchQuery={searchQuery} toolbarTarget={toolbarTarget} />
  );
}
