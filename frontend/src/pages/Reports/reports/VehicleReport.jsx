import { useMemo, useState } from 'react';
import { Fuel, Gauge, IndianRupee, ReceiptText, Route } from 'lucide-react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import CellHint from '@/components/ui/CellHint';
import ExportButton from '../../../components/ui/ExportButton';
import useApi from '../../../hooks/useApi';
import { ReportsService } from '../ReportsService.js';
import { formatINR, formatKm, formatLitres, formatNum } from '../../../utils/formatters';
import { formatDateIST } from '../../../utils/dateUtils';
import { reportDataAge } from '../../../lib/reportFreshness';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import { rangeLabel as periodLabel } from '../../Mileage/mileageDates';
import { VEHICLE_EXPORT_COLUMNS, exportFilterMeta } from './fleetReportUtils';
import { KmplCell, NameCell } from './fleetReportCells';
import ReportFrame, { ReportFooter } from './ReportFrame';
import ReportFilterBar from './ReportFilterBar';
import { daysAgoText } from './reportWords';
import { rangeLabel } from './reportFilters';
import useReportFilterParams from './useReportFilterParams';
import useReportPage from './useReportPage';
import {
  VEHICLE_REPORT_DEFAULT_DATES,
  VEHICLE_REPORT_PAGE_SIZE,
  VEHICLE_SENSOR_EXPORT_COLUMNS,
  billedCell,
  billedShareCell,
  burnedCell,
  costPerKmCell,
  distanceCell,
  fuelCostCell,
  mileageCell,
  recordedMileageCell,
  sensorAnswered,
  sensorGapNotice,
  vehicleSensorKpis,
} from './vehicleReportModel';
import './VehicleReport.css';

const KPI_ICONS = {
  distance: Route,
  burned: Fuel,
  mileage: Gauge,
  cost: IndianRupee,
  billed: ReceiptText,
};

/** One figure on one line; the tooltip says where it came from. */
function Figure({ label, cell, strong = false }) {
  const className = [
    'vrpt-figure',
    cell.missing ? 'is-missing' : '',
    cell.warn ? 'is-warn' : '',
    strong ? 'is-strong' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <CellHint
      label={label}
      value={cell.missing ? null : cell.text}
      details={cell.details}
      ariaLabel={`${label}: ${cell.text}. ${cell.details.join('. ')}`}
      className={className}
    >
      {cell.approx ? '≈ ' : ''}
      {cell.text}
    </CellHint>
  );
}

const sensorColumns = (periodDays, t) => [
  {
    key: 'vehicle',
    label: t('colVehicle'),
    render: (r) => (
      <CellHint
        label={t('colVehicle')}
        value={r.registrationNumber}
        details={[
          [r.vehicleType, r.model].filter((x) => x && x !== '-').join(' · ') || t('modelMissing'),
        ]}
        ariaLabel={t('vehVehicleAria', {
          plate: r.registrationNumber,
          model: r.model || t('vehModelMissingLower'),
        })}
        className={`vrpt-plate${r.isDeleted ? ' is-missing' : ''}`}
        align="start"
      >
        {r.registrationNumber}
      </CellHint>
    ),
  },
  {
    key: 'driver',
    label: t('colDriver'),
    render: (r) => (
      <CellHint
        label={t('assignedDriver')}
        value={r.driverName}
        details={[r.driverName ? t('vehDriverFromRoster') : t('vehDriverNone')]}
        ariaLabel={t('vehDriverAria', { name: r.driverName || t('vehNotAssignedLower') })}
        className={`vrpt-driver${r.driverName ? '' : ' is-missing'}`}
        align="start"
      >
        {r.driverName || t('vehNotAssigned')}
      </CellHint>
    ),
  },
  {
    key: 'distance',
    label: t('colDistance'),
    align: 'right',
    render: (r) => <Figure label={t('colDistance')} cell={distanceCell(r, periodDays, t)} />,
  },
  {
    key: 'burned',
    label: t('colBurned'),
    align: 'right',
    render: (r) => <Figure label={t('colBurned')} cell={burnedCell(r, periodDays, t)} />,
  },
  {
    key: 'mileage',
    label: t('colMileage'),
    align: 'right',
    render: (r) => <Figure label={t('colMileage')} cell={mileageCell(r, t)} strong />,
  },
  {
    key: 'fuelCost',
    label: t('colCostEst'),
    align: 'right',
    render: (r) => <Figure label={t('vehCostLabel')} cell={fuelCostCell(r, t)} />,
  },
  {
    key: 'costPerKm',
    label: t('vehColCostKm'),
    align: 'right',
    render: (r) => <Figure label={t('vehCostKmLabel')} cell={costPerKmCell(r, t)} />,
  },
  {
    key: 'billed',
    label: t('colBilled'),
    align: 'right',
    render: (r) => <Figure label={t('colBilled')} cell={billedCell(r, t)} />,
  },
  {
    key: 'billedShare',
    label: t('vehColShare'),
    align: 'right',
    render: (r) => <Figure label={t('vehColShare')} cell={billedShareCell(r, t)} />,
  },
  {
    key: 'recorded',
    label: t('colRecordedKmpl'),
    align: 'right',
    render: (r) => <Figure label={t('colRecordedKmpl')} cell={recordedMileageCell(r, t)} />,
  },
];

/** The bill-only table, shown when the sensors cannot answer for the period. */
const billColumns = (meta, t) => [
  {
    key: 'vehicle',
    label: t('colVehicle'),
    render: (r) => (
      <NameCell
        primary={r.registrationNumber}
        secondary={[r.vehicleType, r.model].filter((x) => x && x !== '-').join(' · ')}
        isDeleted={r.isDeleted}
      />
    ),
  },
  {
    key: 'bills',
    label: t('vehColBills'),
    align: 'right',
    render: (r) => <div className="cell-primary">{formatNum(r.totalRefuels)}</div>,
  },
  {
    key: 'diesel',
    label: t('colBilled'),
    align: 'right',
    render: (r) => (
      <>
        <div className="cell-primary">{formatLitres(r.totalDieselLiters)}</div>
        <div className="cell-secondary">{formatINR(r.totalDieselCost)}</div>
      </>
    ),
  },
  {
    key: 'distance',
    label: t('vehColDistCycles'),
    align: 'right',
    render: (r) => (
      <div className="cell-primary">{r.totalDistanceKm ? formatKm(r.totalDistanceKm) : '—'}</div>
    ),
  },
  {
    key: 'kmpl',
    label: t('colRecordedKmpl'),
    align: 'right',
    render: (r) => (
      <KmplCell
        value={r.averageEfficiencyKmpl}
        cycleCount={r.cycleCount}
        excludedCycleCount={r.excludedCycleCount}
        plausible={meta.plausibleKmPerL}
      />
    ),
  },
  {
    key: 'costPerKm',
    label: t('vehColCostKmBill'),
    align: 'right',
    render: (r) => (
      <div className="cell-primary">
        {r.costPerKm != null ? formatINR(r.costPerKm, { decimals: 2 }) : '—'}
      </div>
    ),
  },
  {
    key: 'lastBill',
    label: t('vehColLastBill'),
    render: (r) => (
      <div className="cell-primary">{r.lastRefuelAt ? formatDateIST(r.lastRefuelAt) : '—'}</div>
    ),
  },
];

const billKpis = (summary, t) => [
  {
    key: 'spend',
    label: t('kpiFuelSpend'),
    value: formatINR(summary.totalFuelCost),
    icon: IndianRupee,
  },
  {
    key: 'billed',
    label: t('colBilled'),
    value: formatLitres(summary.totalDieselLiters, { decimals: 0 }),
    icon: Fuel,
    tone: 'teal',
  },
  {
    key: 'distance',
    label: t('vehColDistCycles'),
    value: formatKm(summary.totalDistanceKm),
    icon: Route,
    tone: 'violet',
  },
  {
    key: 'recorded',
    label: t('kpiRecordedMileage'),
    value:
      summary.averageKmPerL != null
        ? `${formatNum(summary.averageKmPerL, { decimals: 2 })} km/L`
        : '—',
    icon: Gauge,
    tone: 'orange',
  },
];

/** Where the figures come from and how fresh the bills are, in one line. */
function SourceNote({ meta, range, sensorFirst }) {
  const { t } = useCopy(REPORTS_COPY);
  const gap = sensorGapNotice(meta, t);
  const age = reportDataAge(meta.dataAsOf);
  const bills =
    age.level === 'none'
      ? t('noBillYet')
      : t('latestBill', { date: formatDateIST(meta.dataAsOf), ago: daysAgoText(age.days, t) });
  return (
    <p className="rpt-note" role="status">
      {gap ? <span className="is-warn">{gap} </span> : null}
      {sensorFirst ? (
        <span>
          {range.from && range.to
            ? t('vehNoteSensorFor', { period: periodLabel(range) })
            : t('vehNoteSensor')}{' '}
        </span>
      ) : null}
      <span className={age.level === 'fresh' ? '' : 'is-warn'}>{bills}</span>
    </p>
  );
}

const VehicleReport = () => {
  const { t } = useCopy(REPORTS_COPY);
  // Filters live in the URL (see <ReportFilterBar/>), so this report keeps no
  // filter state and a filtered view can be shared as a link.
  const { filters, range, requestParams, activeCount } = useReportFilterParams({
    defaultDates: VEHICLE_REPORT_DEFAULT_DATES,
  });
  const params = useMemo(() => ({ ...requestParams, includeTelemetry: true }), [requestParams]);
  const filterKey = JSON.stringify(params);
  const [page, setPage] = useReportPage(filterKey);

  const {
    data: response,
    loading,
    error,
    refetch,
  } = useApi(
    (signal) =>
      ReportsService.getVehicleReports(
        { ...params, page, limit: VEHICLE_REPORT_PAGE_SIZE },
        signal,
      ),
    [filterKey, page],
    { scopeKey: filters.manufacturer },
  );

  const rows = response?.data || [];
  const meta = response?.meta || { total: 0, totalPages: 0 };
  const summary = response?.summary;
  const sensorFirst = sensorAnswered(meta);
  // The Table / Chart switch sits beside Export, not on a row of its own.
  const [viewToggleSlot, setViewToggleSlot] = useState(null);

  const columns = sensorFirst ? sensorColumns(meta.sensor?.days, t) : billColumns(meta, t);
  const kpis = !summary
    ? null
    : sensorFirst
      ? vehicleSensorKpis(summary.sensor, t).map((kpi) => ({
          ...kpi,
          icon: KPI_ICONS[kpi.key],
          tone: kpi.tone === 'warn' ? 'orange' : 'blue',
        }))
      : billKpis(summary, t);

  return (
    <ReportFrame
      compact
      className="vrpt"
      title={t('vehTitle')}
      subtitle={t('vehSubtitle')}
      filters={
        <ReportFilterBar
          compact
          defaultDates={VEHICLE_REPORT_DEFAULT_DATES}
          searchPlaceholder={t('vehSearch')}
          showVehicle={false}
          showDriver={false}
        />
      }
      actions={
        <>
          <div ref={setViewToggleSlot} className="vrpt-view-toggle" />
          <ExportButton
            rows={rows}
            columns={sensorFirst ? VEHICLE_SENSOR_EXPORT_COLUMNS : VEHICLE_EXPORT_COLUMNS}
            filename="vehicle-report"
            buttonClass="rpt-btn"
            email={{ label: 'Vehicle report' }}
            fetchAll={() =>
              ReportsService.fetchAllReportRows(ReportsService.getVehicleReports, params)
            }
            meta={{
              filters: exportFilterMeta({
                manufacturer: filters.manufacturer,
                from: range.from,
                to: range.to,
                entityLabel: requestParams.search ? `“${requestParams.search}”` : null,
              }),
            }}
            disabled={!rows.length}
          />
        </>
      }
      notice={response ? <SourceNote meta={meta} range={range} sensorFirst={sensorFirst} /> : null}
      kpis={kpis}
      footer={
        <ReportFooter
          summary={t('vehFooter', {
            range: rangeLabel(page, VEHICLE_REPORT_PAGE_SIZE, meta.total, t),
          })}
          page={page}
          totalPages={meta.totalPages}
          onPage={setPage}
        />
      }
    >
      <OperationalTable
        charts={() => [
          sensorFirst
            ? {
                title: t('vehChartDistance'),
                unit: 'km',
                note: meta.total > rows.length ? t('chartPageNote') : undefined,
                points: rows.map((row) => ({
                  label: row.registrationNumber,
                  value: row.sensorDistanceKm,
                  details: [
                    [t('colBurned'), row.sensorFuelL, 'L'],
                    [t('colMileage'), row.sensorKmPerL, 'km/L'],
                  ],
                })),
              }
            : {
                title: t('vehChartSpend'),
                unit: '₹',
                note: meta.total > rows.length ? t('chartPageNote') : undefined,
                points: rows.map((row) => ({
                  label: row.registrationNumber,
                  value: row.totalFuelCost,
                  details: [
                    [t('vehDieselAdded'), row.totalDieselLiters, 'L'],
                    [t('vehAdblueAdded'), row.totalAdBlueLiters, 'L'],
                  ],
                })),
              },
        ]}
        toolbarTarget={viewToggleSlot}
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={refetch}
        showing={rows.length}
        total={meta.total}
        activeFilters={activeCount}
        emptyTitle={t('vehEmptyTitle')}
        emptyHint={t('vehEmptyHint')}
      />
    </ReportFrame>
  );
};

export default VehicleReport;
