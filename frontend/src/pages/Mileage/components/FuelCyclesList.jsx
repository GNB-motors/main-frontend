import React, { useState } from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { groupSum } from '@/components/operationalCharts/chartData';
import EnterprisePagination from '../../../components/ui/EnterprisePagination';
import StatusChip from '../../../components/ui/StatusChip';
import { useApi } from '../../../hooks/useApi';
import { humanDate } from '../mileageDates';
import { formatKm, formatLitres } from '../../../utils/formatters';
import { MileageApi } from '../mileageApi';
import { mileageBand, isPlausibleKmPerL } from '../cycleRows';
import { fullTankRows } from '../fullTankRows';
import InfoTip from './InfoTip';
import { StatusPill } from '../../../components/overview.primitives.jsx';
import { billCheckView } from '../../../utils/billCheck';
import {
  cycleFlagLabels,
  cycleGapFlags,
  fullBasisText,
  hasCycleFlag,
} from '../../../utils/fuelCycleFields';

const compact = (s) =>
  String(s || '')
    .replace(/[\s\-_]/g, '')
    .toUpperCase();
const kmPerL = (v) => (v != null ? `${v.toFixed(2)} km/L` : '—');
const pct = (v) => (v != null ? `${Math.round(v)}%` : '—');

const COLUMNS = [
  {
    key: 'truck',
    label: 'Truck',
    render: (r) => <span className="mhub-plate">{r.vehicleNo || '—'}</span>,
  },
  {
    key: 'between',
    label: 'Between fills',
    render: (r) => (
      <span className="num">
        {r.openAt ? humanDate(r.openAt) : '—'} →{' '}
        {r.closeAt ? humanDate(r.closeAt) : 'still running'}
      </span>
    ),
  },
  {
    key: 'km',
    label: 'Distance',
    align: 'right',
    render: (r) => <span className="mhub-litres">{formatKm(r.km)}</span>,
  },
  {
    key: 'bills',
    label: 'Diesel for round',
    align: 'right',
    render: (r) => (
      <span className="mhub-litres">{formatLitres(r.fuelForRound, { decimals: 0 })}</span>
    ),
  },
  {
    key: 'mileage',
    label: 'Mileage',
    render: (r) => {
      // Where the km/L came from: "from slips" or "from register rows". A
      // cycle whose ends were not both full tanks has no km/L, and it says
      // why instead of leaving a bare dash.
      const basis = fullBasisText(r.fullBasis);
      const fillUnknown = hasCycleFlag(r.flags, 'FILL_TYPE_UNKNOWN');
      return (
        <span className="mhub-cell">
          <span className="mhub-litres">{kmPerL(r.kmPerLTankToTank)}</span>
          {fillUnknown ? (
            <span className="mhub-sub">fill type not recorded</span>
          ) : basis ? (
            <span className="mhub-sub">{basis}</span>
          ) : null}
          {r.kmPerLTankToTank != null && !isPlausibleKmPerL(r.kmPerLTankToTank) ? (
            <span
              className="mhub-excluded"
              title="Outside 0.8–8 km/L, so this round is left out of the average. Usually a wrong odometer on a bill or a fill marked full that was not."
            >
              Excluded · check the bill
            </span>
          ) : (
            <StatusChip group="mileageBand" value={mileageBand(r.kmPerLTankToTank)} fallback="" />
          )}
          <InfoTip
            explanation={{
              title: 'Mileage for this round',
              text: 'Odometer km divided by the closing full fill plus diesel top-ups, excluding the opening fill. Register MAIN rows are treated as full tanks. If the round’s diesel total was not supplied, it stays blank rather than using purchases that include the opening fill.',
              lines: [
                ['Distance', formatKm(r.km)],
                ['Diesel for round', formatLitres(r.fuelForRound)],
                ['Purchases in window (includes opening fill)', formatLitres(r.fuelBills)],
                ['Engine burned', formatLitres(r.fuelEcu)],
                ['Mileage by engine', kmPerL(r.kmPerLEcu)],
                ['Km seen by tracker', pct(r.kmCoveragePct)],
                ['Diesel seen by engine', pct(r.fuelCoveragePct)],
              ],
            }}
          />
        </span>
      );
    },
  },
  {
    key: 'status',
    label: 'Status',
    render: (r) => {
      const bill = billCheckView(r.lossCheck);
      // A flag says what was not measured. Its words never blame the truck.
      // The fill-type flag is not repeated here — the km/L cell says it.
      const notes = cycleFlagLabels(cycleGapFlags(r.flags));
      return (
        <span className="mhub-cell">
          <StatusChip group="fuelCycle" value={r.status} />
          {bill && (
            <span title={bill.reason || undefined}>
              <StatusPill tone={bill.tone}>Loss flagged · {bill.label}</StatusPill>
            </span>
          )}
          {notes.length ? <span className="mhub-sub">{notes.join(' · ')}</span> : null}
        </span>
      );
    },
  },
];

/**
 * GET /api/reports/fuel-cycles — fill-to-fill rounds built nightly from bills
 * and the OIL REPORT register. The endpoint returns every round in the range
 * (newest first, capped at 5,000), so search and paging happen here.
 */
export default function FuelCyclesList({ range, searchQuery = '', toolbarTarget = null }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [queryKey, setQueryKey] = useState(
    `${searchQuery}|${range.manufacturer || ''}|${range.from}|${range.to}`,
  );
  const nextKey = `${searchQuery}|${range.manufacturer || ''}|${range.from}|${range.to}`;
  if (queryKey !== nextKey) {
    setQueryKey(nextKey);
    setPage(1);
  }

  const { data, loading, error, refetch } = useApi(
    (signal) => MileageApi.fuelCycles(range, signal),
    [range.manufacturer, range.from, range.to],
  );
  const rows = fullTankRows(data?.data?.rows || [], range);
  const needle = compact(searchQuery);
  const filtered = needle ? rows.filter((r) => compact(r.vehicleNo).includes(needle)) : rows;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <p className="mhub-note">
        Rounds whose closing full fill falls in the selected dates (IST). Opening fills may be
        earlier. Register MAIN rows are treated as full tanks; their fill type was not recorded.
      </p>
      {data?.data?.truncated && (
        <p className="mhub-note" role="status">
          The server limited the records returned. This list may not include every full-tank round.
        </p>
      )}
      <OperationalTable
        toolbarTarget={toolbarTarget}
        charts={() => [
          {
            title: 'Diesel used by truck across full-tank rounds',
            unit: 'L',
            points: groupSum(
              filtered,
              (row) => row.vehicleNo,
              (row) => row.fuelForRound,
            ),
          },
        ]}
        columns={COLUMNS}
        rows={pageRows}
        rowKey={(r) => r.id}
        loading={loading && !data}
        error={error}
        onRetry={refetch}
        showing={pageRows.length}
        total={filtered.length}
        emptyTitle="No full-tank rounds in these dates"
        emptyHint="Pick a wider date range."
        pagination={
          <EnterprisePagination
            page={page}
            totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        }
      />
    </>
  );
}
