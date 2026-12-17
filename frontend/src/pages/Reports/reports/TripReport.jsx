import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Route, Truck, Waypoints } from 'lucide-react';
import ManufacturerFilter from '../../../components/filters/ManufacturerFilter';
import useManufacturerFilter from '../../../hooks/useManufacturerFilter';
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
import useReportPage from './useReportPage';
import {
  buildTripFilterParams,
  defaultTripRange,
  newestFirst,
  rangeFilterCount,
  tripReportSummary,
} from './tripReportsUtils';
import { TRIP_FILE_COLUMNS, TRIP_TABLE_COLUMNS, tripFileRow, tripTotals } from './tripReportModel';

/** Every finished trip: where it loaded, where it unloaded, when, and how far (?report=trips). */
export default function TripReport() {
  const navigate = useNavigate();
  const { manufacturer, setManufacturer } = useManufacturerFilter();
  const [range, setRange] = useState(defaultTripRange);
  const [search, setSearch] = useState('');
  const [vehicleId, setVehicleId] = useState('all');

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
    () => rows.filter((r) => matchesSearch(search, [r.vehicleNumber, r.driverName, r.from, r.to])),
    [rows, search],
  );
  const fileRows = useMemo(() => filtered.map(tripFileRow), [filtered]);
  const totals = useMemo(() => tripTotals(filtered), [filtered]);

  const [page, setPage] = useReportPage(`${paramsKey}|${search.trim()}`);
  const pageRows = pageSlice(filtered, page);

  const activeFilters =
    (manufacturer ? 1 : 0) +
    rangeFilterCount(range, defaultTripRange()) +
    (search ? 1 : 0) +
    (vehicleId !== 'all' ? 1 : 0);
  const entityLabel =
    [
      vehicleId !== 'all' && rows[0] ? rows[0].vehicleNumber : null,
      search.trim() ? `“${search.trim()}”` : null,
    ]
      .filter(Boolean)
      .join(' · ') || null;
  const meta = { filters: exportFilterMeta({ ...range, entityLabel }) };

  const kpis = [
    { label: 'Finished trips', value: formatNum(totals.trips), icon: Waypoints },
    { label: 'Trucks', value: formatNum(totals.trucks), icon: Truck, tone: 'teal' },
    {
      label: 'Distance',
      value: formatKm(totals.km),
      icon: Route,
      tone: 'violet',
      hint: 'Km from the loading place to the unloading place, all trips together',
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
      title="Trip Report"
      subtitle="Finished trips: where each truck loaded and unloaded, when, and how far. Trips still on the road or waiting for your check are on the Trips page."
      filters={
        <>
          <ReportDateRange from={range.from} to={range.to} onChange={setRange} />
          <ManufacturerFilter value={manufacturer} onChange={setManufacturer} />
          <VehiclePicker value={vehicleId} onChange={setVehicleId} />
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
              setVehicleId('all');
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
          })}
          page={page}
          totalPages={pageCount(filtered.length)}
          onPage={setPage}
        />
      }
    >
      <DataTable
        columns={TRIP_TABLE_COLUMNS}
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
