import { useMemo } from 'react';
import { toast } from 'react-toastify';
import { Fuel, Gauge, IndianRupee, ListChecks, Route } from 'lucide-react';
import CellHint from '../../../components/ui/CellHint';
import DataTable from '../../../components/ui/DataTable';
import ExportButton from '../../../components/ui/ExportButton';
import useApi from '../../../hooks/useApi';
import { ReportsService } from '../ReportsService.js';
import { exportFilteredReportCsv } from '../../../utils/reportCsvExport';
import { formatINR, formatKm, formatLitres, formatNum } from '../../../utils/formatters';
import { formatDateIST } from '../../../utils/dateUtils';
import { daysAgoLabel, reportDataAge } from '../../../lib/reportFreshness';
import { useMileageIntervalReportColumns } from './useMileageIntervalReportColumns.jsx';
import ReportFrame, { ReportFooter, ReportSelect } from './ReportFrame';
import ReportFilterBar from './ReportFilterBar';
import { rangeLabel } from './reportFilters';
import useReportFilterParams from './useReportFilterParams';
import useReportPage from './useReportPage';
import {
  CYCLE_STATUS_OPTIONS,
  DEFAULT_CYCLE_STATUS,
  FUEL_CYCLE_PAGE_SIZE,
  billedCell,
  burnedCell,
  closedCell,
  compareCell,
  costCell,
  cycleSensorAnswered,
  cycleStatus,
  defCell,
  fuelCycleKpis,
  openedCell,
  recordedDistanceCell,
  recordedMileageCell,
  sensorDistanceCell,
  sensorMileageCell,
  vehicleCell,
} from './fuelCycleReportModel';
import './FuelCycleReport.css';

// Server-side row cap of GET /reports/mileage-intervals/export.
const MILEAGE_EXPORT_CAP = 5000;

/** One value on one line; the tooltip says where it came from. */
function Cell({ label, cell, kind = 'num', recorded = false }) {
  const className = [
    kind === 'num' ? 'fcrpt-num' : kind === 'plate' ? 'fcrpt-plate' : 'fcrpt-text',
    recorded ? 'is-recorded' : '',
    cell.missing ? 'is-missing' : '',
    cell.muted ? 'is-muted' : '',
    cell.warn ? 'is-warn' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <CellHint
      label={label}
      details={cell.details}
      ariaLabel={`${label}: ${cell.text}. ${cell.details.join('. ')}`}
      className={className}
      align={kind === 'num' ? 'end' : 'start'}
    >
      {cell.approx ? '≈ ' : ''}
      {cell.text}
    </CellHint>
  );
}

const number = (key, label, build, recorded = false) => ({
  key,
  label,
  align: 'right',
  render: (row) => <Cell label={label} cell={build(row)} recorded={recorded} />,
});

/** Sensor figure, then the figure from the bills, measure by measure. */
const SENSOR_COLUMNS = [
  {
    key: 'vehicle',
    label: 'Vehicle',
    render: (row) => <Cell label="Vehicle" cell={vehicleCell(row)} kind="plate" />,
  },
  {
    key: 'opened',
    label: 'Opened',
    render: (row) => <Cell label="Cycle opened" cell={openedCell(row)} kind="text" />,
  },
  {
    key: 'closed',
    label: 'Closed',
    render: (row) => <Cell label="Cycle closed" cell={closedCell(row)} kind="text" />,
  },
  number('sensorKm', 'Sensor km', sensorDistanceCell),
  number('recordedKm', 'Recorded km', recordedDistanceCell, true),
  number('burned', 'Diesel burned (L)', burnedCell),
  number('billed', 'Diesel billed (L)', billedCell, true),
  number('sensorKmPerL', 'Sensor km/L', sensorMileageCell),
  number('recordedKmPerL', 'Recorded km/L', recordedMileageCell, true),
  number('def', 'DEF used (L)', defCell),
  number('cost', 'Diesel cost (est.)', costCell),
  {
    key: 'compare',
    label: 'Recorded vs sensor',
    render: (row) => <Cell label="Recorded vs sensor" cell={compareCell(row)} kind="text" />,
  },
];

const KPI_ICONS = { completed: ListChecks, sensor: Gauge, recorded: Gauge, gaps: Route };

/** What a server without the sensor half gives: the bill-only totals. */
const billKpis = (summary) => [
  { label: 'Cycles', value: formatNum(summary.totalCycles), icon: ListChecks },
  { label: 'Distance', value: formatKm(summary.totalDistanceKm), icon: Route, tone: 'violet' },
  {
    label: 'Fuel',
    value: formatLitres(summary.totalFuelLiters, { decimals: 0 }),
    icon: Fuel,
    tone: 'teal',
  },
  {
    label: 'Average mileage',
    value:
      summary.averageKmPerL != null
        ? `${formatNum(summary.averageKmPerL, { decimals: 2 })} km/L`
        : '—',
    icon: Gauge,
    tone: 'orange',
  },
  { label: 'Fuel cost', value: formatINR(summary.totalCost), icon: IndianRupee, tone: 'green' },
];

/** Where the figures come from and how fresh the bills are, in one line. */
function SourceNote({ meta, sensorFirst }) {
  const age = reportDataAge(meta.dataAsOf);
  const bills =
    age.level === 'none'
      ? 'No fuel bill has been logged yet.'
      : `Latest fuel bill: ${formatDateIST(meta.dataAsOf)} (${daysAgoLabel(age.days)}).`;
  return (
    <p className="fcrpt-note" role="status">
      {sensorFirst ? (
        <span>
          Sensor columns are the truck&apos;s own readings between the two full-tank bills; recorded
          columns come from the bills.{' '}
        </span>
      ) : null}
      <span className={age.level === 'fresh' ? '' : 'is-warn'}>{bills}</span>
    </p>
  );
}

/** Every full-tank to full-tank cycle (?report=mileageIntervals). */
const MileageIntervalReport = () => {
  // Filters live in the URL (see <ReportFilterBar/>), so this report keeps no
  // filter state and a filtered view can be shared as a link.
  const { filters, requestParams, activeCount } = useReportFilterParams();
  const status = cycleStatus(filters);
  const params = useMemo(() => ({ ...requestParams, status }), [requestParams, status]);
  const filterKey = JSON.stringify(params);
  const [page, setPage] = useReportPage(filterKey);

  const {
    data: response,
    loading,
    error,
    refetch,
  } = useApi(
    (signal) =>
      ReportsService.getMileageIntervalReports(
        { ...params, page, limit: FUEL_CYCLE_PAGE_SIZE },
        signal,
      ),
    [filterKey, page],
    { scopeKey: requestParams.manufacturer },
  );

  const rows = response?.data || [];
  const meta = response?.meta || { total: 0, totalPages: 0 };
  const summary = response?.summary;
  const sensorFirst = cycleSensorAnswered(response);
  const billColumns = useMileageIntervalReportColumns();

  const exportCycles = async (format) => {
    if (meta.total > MILEAGE_EXPORT_CAP) {
      toast.info(
        `The file holds the newest ${MILEAGE_EXPORT_CAP.toLocaleString('en-IN')} of ${meta.total.toLocaleString('en-IN')} cycles. Narrow the dates for the rest.`,
      );
    }
    // Excel: the owner workbook (what to check, where each vehicle's litres
    // went, idling, missing bills, every cycle); CSV: the flat rows.
    await exportFilteredReportCsv({
      fetchExport: (f) =>
        ReportsService.exportReportCsv('/api/reports/mileage-intervals/export', f),
      filters: format === 'xlsx' ? { ...params, format: 'xlsx' } : params,
      filenamePrefix: 'fuel_cycles_report',
      extension: format,
      errorMessage: 'Could not export the fuel cycles report.',
    });
  };

  const kpis = !summary
    ? response
      ? [{ label: 'Cycles', value: formatNum(meta.total), icon: ListChecks }]
      : null
    : sensorFirst
      ? fuelCycleKpis(summary).map((kpi) => ({
          ...kpi,
          icon: KPI_ICONS[kpi.key],
          tone: kpi.tone === 'warn' ? 'orange' : 'blue',
        }))
      : billKpis(summary);

  return (
    <ReportFrame
      compact
      className="fcrpt"
      title="Fuel Cycles"
      subtitle={
        sensorFirst || !response
          ? 'Full tank to full tank: what the sensors measured, with the bills beside it'
          : 'Full tank to full tank, from the fuel bills'
      }
      filters={
        <ReportFilterBar
          compact
          searchPlaceholder="Search vehicle number"
          showVehicle={false}
          showDriver={false}
          extra={({ setFilter }) => (
            <ReportSelect
              label="Cycles"
              value={status}
              onChange={(value) => setFilter('status', value === DEFAULT_CYCLE_STATUS ? '' : value)}
              options={CYCLE_STATUS_OPTIONS}
              width={130}
            />
          )}
        />
      }
      actions={
        <ExportButton
          buttonClass="rpt-btn"
          onExport={exportCycles}
          email={{
            report: 'mileage-intervals',
            label: 'Fuel cycles report',
            params: { ...params, format: 'xlsx' },
          }}
          disabled={!response}
        />
      }
      notice={
        response && 'dataAsOf' in meta ? <SourceNote meta={meta} sensorFirst={sensorFirst} /> : null
      }
      kpis={kpis}
      footer={
        <ReportFooter
          summary={`${rangeLabel(page, FUEL_CYCLE_PAGE_SIZE, meta.total)} cycles`}
          page={page}
          totalPages={meta.totalPages}
          onPage={setPage}
        />
      }
    >
      <DataTable
        columns={sensorFirst ? SENSOR_COLUMNS : billColumns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={refetch}
        showing={rows.length}
        total={meta.total}
        activeFilters={activeCount}
        emptyTitle={
          status === 'ONGOING' ? 'No cycle is open for these filters' : 'No fuel cycles found'
        }
        emptyHint="A cycle is listed once a full-tank bill opens it. Widen the dates, clear the search or choose All cycles."
      />
    </ReportFrame>
  );
};

export default MileageIntervalReport;
