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
import { reportDataAge } from '../../../lib/reportFreshness';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import { useMileageIntervalReportColumns } from './useMileageIntervalReportColumns.jsx';
import ReportFrame, { ReportFooter, ReportSelect } from './ReportFrame';
import ReportFilterBar from './ReportFilterBar';
import { daysAgoText } from './reportWords';
import { rangeLabel } from './reportFilters';
import useReportFilterParams from './useReportFilterParams';
import useReportPage from './useReportPage';
import {
  DEFAULT_CYCLE_STATUS,
  FUEL_CYCLE_PAGE_SIZE,
  billedCell,
  burnedCell,
  closedCell,
  compareCell,
  costCell,
  cycleSensorAnswered,
  cycleStatus,
  cycleStatusOptions,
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
const sensorColumns = (t) => [
  {
    key: 'vehicle',
    label: t('colVehicle'),
    render: (row) => <Cell label={t('colVehicle')} cell={vehicleCell(row, t)} kind="plate" />,
  },
  {
    key: 'opened',
    label: t('cycColOpened'),
    render: (row) => <Cell label={t('cycOpenedLabel')} cell={openedCell(row, t)} kind="text" />,
  },
  {
    key: 'closed',
    label: t('cycColClosed'),
    render: (row) => (
      <Cell label={t('cycClosedLabel')} cell={closedCell(row, undefined, t)} kind="text" />
    ),
  },
  number('sensorKm', t('cycColSensorKm'), (row) => sensorDistanceCell(row, t)),
  number('recordedKm', t('cycColRecordedKm'), (row) => recordedDistanceCell(row, t), true),
  number('burned', t('cycColBurned'), (row) => burnedCell(row, t)),
  number('billed', t('cycColBilled'), (row) => billedCell(row, t), true),
  number('sensorKmPerL', t('colSensorKmpl'), (row) => sensorMileageCell(row, t)),
  number('recordedKmPerL', t('colRecordedKmpl'), (row) => recordedMileageCell(row, t), true),
  number('def', t('colDefUsedL'), (row) => defCell(row, t)),
  number('cost', t('colCostEst'), (row) => costCell(row, t)),
  {
    key: 'compare',
    label: t('colRecordedVsSensor'),
    render: (row) => (
      <Cell label={t('colRecordedVsSensor')} cell={compareCell(row, t)} kind="text" />
    ),
  },
];

const KPI_ICONS = { completed: ListChecks, sensor: Gauge, recorded: Gauge, gaps: Route };

/** What a server without the sensor half gives: the bill-only totals. */
const billKpis = (summary, t) => [
  { key: 'cycles', label: t('colCycles'), value: formatNum(summary.totalCycles), icon: ListChecks },
  {
    key: 'distance',
    label: t('colDistance'),
    value: formatKm(summary.totalDistanceKm),
    icon: Route,
    tone: 'violet',
  },
  {
    key: 'fuel',
    label: t('cycKpiFuel'),
    value: formatLitres(summary.totalFuelLiters, { decimals: 0 }),
    icon: Fuel,
    tone: 'teal',
  },
  {
    key: 'mileage',
    label: t('cycKpiAvgMileage'),
    value:
      summary.averageKmPerL != null
        ? `${formatNum(summary.averageKmPerL, { decimals: 2 })} km/L`
        : '—',
    icon: Gauge,
    tone: 'orange',
  },
  {
    key: 'cost',
    label: t('cycKpiFuelCost'),
    value: formatINR(summary.totalCost),
    icon: IndianRupee,
    tone: 'green',
  },
];

/** Where the figures come from and how fresh the bills are, in one line. */
function SourceNote({ meta, sensorFirst }) {
  const { t } = useCopy(REPORTS_COPY);
  const age = reportDataAge(meta.dataAsOf);
  const bills =
    age.level === 'none'
      ? t('noBillYet')
      : t('latestBill', { date: formatDateIST(meta.dataAsOf), ago: daysAgoText(age.days, t) });
  return (
    <p className="rpt-note" role="status">
      {sensorFirst ? <span>{t('cycNoteSensor')} </span> : null}
      <span className={age.level === 'fresh' ? '' : 'is-warn'}>{bills}</span>
    </p>
  );
}

/** Every full-tank to full-tank cycle (?report=mileageIntervals). */
const MileageIntervalReport = () => {
  const { t } = useCopy(REPORTS_COPY);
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
        t('cycExportCap', {
          cap: MILEAGE_EXPORT_CAP.toLocaleString('en-IN'),
          total: meta.total.toLocaleString('en-IN'),
        }),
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
      errorMessage: t('cycExportFail'),
    });
  };

  const kpis = !summary
    ? response
      ? [{ key: 'cycles', label: t('colCycles'), value: formatNum(meta.total), icon: ListChecks }]
      : null
    : sensorFirst
      ? fuelCycleKpis(summary, t).map((kpi) => ({
          ...kpi,
          icon: KPI_ICONS[kpi.key],
          tone: kpi.tone === 'warn' ? 'orange' : 'blue',
        }))
      : billKpis(summary, t);

  return (
    <ReportFrame
      compact
      className="fcrpt"
      title={t('cycTitle')}
      subtitle={sensorFirst || !response ? t('cycSubtitleSensor') : t('cycSubtitleBills')}
      filters={
        <ReportFilterBar
          compact
          searchPlaceholder={t('searchVehicleNumber')}
          showVehicle={false}
          showDriver={false}
          extra={({ setFilter }) => (
            <ReportSelect
              label={t('colCycles')}
              value={status}
              onChange={(value) => setFilter('status', value === DEFAULT_CYCLE_STATUS ? '' : value)}
              options={cycleStatusOptions(t)}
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
          summary={t('cycFooter', {
            range: rangeLabel(page, FUEL_CYCLE_PAGE_SIZE, meta.total, t),
          })}
          page={page}
          totalPages={meta.totalPages}
          onPage={setPage}
        />
      }
    >
      <DataTable
        columns={sensorFirst ? sensorColumns(t) : billColumns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={refetch}
        showing={rows.length}
        total={meta.total}
        activeFilters={activeCount}
        emptyTitle={status === 'ONGOING' ? t('cycEmptyOpen') : t('cycEmptyNone')}
        emptyHint={t('cycEmptyHint')}
      />
    </ReportFrame>
  );
};

export default MileageIntervalReport;
