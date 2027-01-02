import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, Route, Truck, Waypoints } from 'lucide-react';
import ManufacturerFilter from '../../../components/filters/ManufacturerFilter';
import useManufacturerFilter from '../../../hooks/useManufacturerFilter';
import CellHint from '../../../components/ui/CellHint';
import DataTable from '../../../components/ui/DataTable';
import ExportButton from '../../../components/ui/ExportButton';
import ShareFileButton from '../../../components/ui/ShareFileButton';
import useApi from '../../../hooks/useApi';
import { ReportsService } from '../ReportsService.js';
import { formatKm, formatNum } from '../../../utils/formatters';
import { formatDuration } from '../../../utils/redesign/format';
import { exportFilterMeta } from './fleetReportUtils';
import ReportFrame, {
  ReportClear,
  ReportDateRange,
  ReportFooter,
  ReportSearch,
} from './ReportFrame';
import { VehiclePicker } from './ReportEntityPicker';
import { matchesSearch, pageCount, pageSlice } from './reportFilters';
import { ALL, readFilterParams, resolveRange } from './reportFilterParams';
import useReportPage from './useReportPage';
import TripReturnButton from '../../AutoTrips/TripReturnButton';
import {
  buildTripFilterParams,
  defaultTripRange,
  newestFirst,
  rangeFilterCount,
  tripReportSummary,
} from './tripReportsUtils';
import {
  TRIP_FILE_COLUMNS,
  TRIP_REPORT_PAGE_SIZE,
  TRIP_TABLE_COLUMNS,
  UNNAMED_TURNAROUND,
  UNNAMED_TURNAROUND_HINT,
  loadedMileageDoubt,
  tripFileRow,
  tripTimeDetails,
  tripTotals,
  unloadedAt,
} from './tripReportModel';
import './TripReport.css';

const DASH = '—';

/** Numbers in the figure font; names on one line, in full on hover or focus. */
const TABLE_COLUMNS = TRIP_TABLE_COLUMNS.map((column) => ({
  ...column,
  render: (row) => {
    const shown = column.render(row);
    if (shown === DASH) return <span className="trpt-missing">{DASH}</span>;
    if (column.key === 'minutes') {
      const details = tripTimeDetails(row);
      return (
        <CellHint
          label={column.label}
          value={shown}
          details={details}
          ariaLabel={`${column.label}: ${shown}. ${details.join('. ')}`}
        >
          <span className="trpt-num">{shown}</span>
        </CellHint>
      );
    }
    const doubt = column.key === 'mileageKmPerL' ? loadedMileageDoubt(row) : null;
    if (doubt) {
      return (
        <CellHint
          label={column.label}
          value={shown}
          details={[doubt]}
          ariaLabel={`${column.label}: ${shown}. ${doubt}`}
        >
          <span className="trpt-num is-warn">{shown}</span>
        </CellHint>
      );
    }
    if (column.number) return <span className="trpt-num">{shown}</span>;
    if (!column.clip) return shown;
    const details = shown === UNNAMED_TURNAROUND ? [UNNAMED_TURNAROUND_HINT] : [shown];
    return (
      <CellHint
        label={column.label}
        details={details}
        ariaLabel={`${column.label}: ${details.join('. ')}`}
      >
        <span className={`trpt-clip trpt-clip--${column.key}`}>{shown}</span>
      </CellHint>
    );
  },
}));

/** Every finished trip: where it loaded, where it unloaded, when, and how far (?report=trips). */
export default function TripReport() {
  const navigate = useNavigate();
  const { manufacturer, setManufacturer } = useManufacturerFilter();
  // The Trips page opens this report with its own period and truck in the link.
  const [searchParams] = useSearchParams();
  const [linked] = useState(() => readFilterParams(searchParams));
  const [range, setRange] = useState(() => {
    const { from, to } = resolveRange(linked);
    return from ? { from, to } : defaultTripRange();
  });
  const [search, setSearch] = useState('');
  const [vehicleId, setVehicleId] = useState(linked.vehicle);

  const params = useMemo(
    () => buildTripFilterParams({ ...range, manufacturer, vehicleId }),
    [range, manufacturer, vehicleId],
  );
  const paramsKey = JSON.stringify(params);
  const {
    data: response,
    loading,
    error,
    refetch,
  } = useApi((signal) => ReportsService.getTrips(params, signal), [paramsKey], {
    scopeKey: manufacturer,
  });

  const rows = useMemo(
    () => (error ? [] : newestFirst(response?.data || [], (r) => r.leftAt ?? r.date)),
    [response, error],
  );
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesSearch(search, [r.vehicleNumber, r.driverName, r.from, unloadedAt(r)]),
      ),
    [rows, search],
  );
  const fileRows = useMemo(() => filtered.map(tripFileRow), [filtered]);
  const totals = useMemo(() => tripTotals(filtered), [filtered]);

  const [page, setPage] = useReportPage(`${paramsKey}|${search.trim()}`);
  const pageRows = pageSlice(filtered, page, TRIP_REPORT_PAGE_SIZE);

  const activeFilters =
    (manufacturer ? 1 : 0) +
    rangeFilterCount(range, defaultTripRange()) +
    (search ? 1 : 0) +
    (vehicleId !== ALL ? 1 : 0);
  const entityLabel =
    [
      vehicleId !== ALL && rows[0] ? rows[0].vehicleNumber : null,
      search.trim() ? `“${search.trim()}”` : null,
    ]
      .filter(Boolean)
      .join(' · ') || null;
  const meta = { filters: exportFilterMeta({ ...range, entityLabel }) };

  const kpis = [
    {
      label: 'Finished trips',
      value: formatNum(totals.trips),
      note: `${formatNum(totals.trucks)} ${totals.trucks === 1 ? 'truck' : 'trucks'}`,
      icon: Waypoints,
    },
    {
      label: 'Loaded km',
      value: formatKm(totals.km),
      icon: Route,
      tone: 'violet',
      hint: 'Km from the loading place to the unloading place, all trips together',
    },
    {
      label: 'Empty km',
      value: formatKm(totals.emptyKm),
      note:
        totals.emptySharePct == null
          ? null
          : `${totals.emptySharePct}% of km on ${formatNum(totals.emptyTrips)} trips`,
      icon: Truck,
      tone: 'teal',
      hint: `Km driven empty after unloading, until the next loading. Measured on ${formatNum(totals.emptyTrips)} of ${formatNum(totals.trips)} trips; the share is over those trips only.`,
    },
    {
      label: 'Typical time on road',
      value: totals.typicalMin == null ? '—' : formatDuration(totals.typicalMin),
      icon: Clock,
      tone: 'orange',
      hint: 'Half of these trips were quicker than this, half were slower',
    },
  ];

  return (
    <ReportFrame
      compact
      className="trpt"
      title="Trip Report"
      back={<TripReturnButton />}
      subtitle="Finished trips only. Running trips and trips waiting for your check are on the Trips page."
      filters={
        <>
          <ReportDateRange from={range.from} to={range.to} onChange={setRange} />
          <ManufacturerFilter value={manufacturer} onChange={setManufacturer} />
          <VehiclePicker
            value={vehicleId}
            valueLabel={vehicleId === linked.vehicle ? linked.vehicleLabel : undefined}
            onChange={setVehicleId}
          />
          <ReportSearch
            value={search}
            onChange={setSearch}
            placeholder="Search vehicle, driver, place"
          />
          <ReportClear
            active={activeFilters > 0}
            onClear={() => {
              setRange(defaultTripRange());
              setSearch('');
              setManufacturer('');
              setVehicleId(ALL);
            }}
          />
        </>
      }
      actions={
        <>
          <ShareFileButton
            title="Trip report"
            columns={TRIP_FILE_COLUMNS}
            rows={fileRows}
            filename="trip-report"
            meta={meta}
            buttonClass="rpt-btn"
            disabled={!filtered.length}
          />
          <ExportButton
            columns={TRIP_FILE_COLUMNS}
            rows={fileRows}
            filename="trip-report"
            buttonClass="rpt-btn"
            email={{ label: 'Trip report' }}
            meta={meta}
            disabled={!filtered.length}
          />
        </>
      }
      kpis={response && !error ? kpis : null}
      footer={
        <ReportFooter
          summary={tripReportSummary({
            page,
            total: filtered.length,
            noun: 'trips',
            truncated: Boolean(response?.truncated),
            capNoun: 'trips',
            pageSize: TRIP_REPORT_PAGE_SIZE,
          })}
          page={page}
          totalPages={pageCount(filtered.length, TRIP_REPORT_PAGE_SIZE)}
          onPage={setPage}
        />
      }
    >
      <DataTable
        columns={TABLE_COLUMNS}
        rows={pageRows}
        rowKey={(r) => r.autoTripId}
        loading={loading}
        error={error}
        onRetry={refetch}
        showing={pageRows.length}
        total={filtered.length}
        activeFilters={activeFilters}
        onRowClick={(r) => navigate(`/auto-trips/${r.autoTripId}`)}
        emptyTitle="No finished trips in these dates"
        emptyHint="Widen the dates or clear the filters. A trip is listed once the truck has reached the unloading place."
      />
    </ReportFrame>
  );
}
