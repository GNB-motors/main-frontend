import { useMemo, useState } from 'react';
import { Fuel, Gauge, IndianRupee, ReceiptText, Route } from 'lucide-react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import CellHint from '@/components/ui/CellHint';
import ExportButton from '../../../components/ui/ExportButton';
import useApi from '../../../hooks/useApi';
import { ReportsService } from '../ReportsService.js';
import { formatINR, formatKm, formatLitres, formatNum } from '../../../utils/formatters';
import { formatDateIST } from '../../../utils/dateUtils';
import { daysAgoLabel, reportDataAge } from '../../../lib/reportFreshness';
import { rangeLabel as periodLabel } from '../../Mileage/mileageDates';
import { VEHICLE_EXPORT_COLUMNS, exportFilterMeta } from './fleetReportUtils';
import { KmplCell, NameCell } from './fleetReportCells';
import ReportFrame, { ReportFooter } from './ReportFrame';
import ReportFilterBar from './ReportFilterBar';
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

const sensorColumns = (periodDays) => [
  {
    key: 'vehicle',
    label: 'Vehicle',
    render: (r) => (
      <CellHint
        label="Vehicle"
        value={r.registrationNumber}
        details={[
          [r.vehicleType, r.model].filter((x) => x && x !== '-').join(' · ') ||
            'Model not on record',
        ]}
        ariaLabel={`Vehicle ${r.registrationNumber}, ${r.model || 'model not on record'}`}
        className={`vrpt-plate${r.isDeleted ? ' is-missing' : ''}`}
        align="start"
      >
        {r.registrationNumber}
      </CellHint>
    ),
  },
  {
    key: 'driver',
    label: 'Driver',
    render: (r) => (
      <CellHint
        label="Assigned driver"
        value={r.driverName}
        details={[
          r.driverName
            ? 'From the driver roster, on the last day of the period.'
            : 'The roster has no single driver on this truck for the period.',
        ]}
        ariaLabel={`Assigned driver: ${r.driverName || 'not assigned'}`}
        className={`vrpt-driver${r.driverName ? '' : ' is-missing'}`}
        align="start"
      >
        {r.driverName || 'Not assigned'}
      </CellHint>
    ),
  },
  {
    key: 'distance',
    label: 'Distance',
    align: 'right',
    render: (r) => <Figure label="Distance" cell={distanceCell(r, periodDays)} />,
  },
  {
    key: 'burned',
    label: 'Diesel burned',
    align: 'right',
    render: (r) => <Figure label="Diesel burned" cell={burnedCell(r, periodDays)} />,
  },
  {
    key: 'mileage',
    label: 'Mileage',
    align: 'right',
    render: (r) => <Figure label="Mileage" cell={mileageCell(r)} strong />,
  },
  {
    key: 'fuelCost',
    label: 'Diesel cost (est.)',
    align: 'right',
    render: (r) => <Figure label="Diesel cost, estimate" cell={fuelCostCell(r)} />,
  },
  {
    key: 'costPerKm',
    label: '₹/km (est.)',
    align: 'right',
    render: (r) => <Figure label="Diesel ₹ per km, estimate" cell={costPerKmCell(r)} />,
  },
  {
    key: 'billed',
    label: 'Diesel billed',
    align: 'right',
    render: (r) => <Figure label="Diesel billed" cell={billedCell(r)} />,
  },
  {
    key: 'billedShare',
    label: 'Billed vs burned',
    align: 'right',
    render: (r) => <Figure label="Billed vs burned" cell={billedShareCell(r)} />,
  },
  {
    key: 'recorded',
    label: 'Recorded km/L',
    align: 'right',
    render: (r) => <Figure label="Recorded km/L" cell={recordedMileageCell(r)} />,
  },
];

/** The bill-only table, shown when the sensors cannot answer for the period. */
const billColumns = (meta) => [
  {
    key: 'vehicle',
    label: 'Vehicle',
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
    label: 'Bills',
    align: 'right',
    render: (r) => <div className="cell-primary">{formatNum(r.totalRefuels)}</div>,
  },
  {
    key: 'diesel',
    label: 'Diesel billed',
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
    label: 'Distance in cycles',
    align: 'right',
    render: (r) => (
      <div className="cell-primary">{r.totalDistanceKm ? formatKm(r.totalDistanceKm) : '—'}</div>
    ),
  },
  {
    key: 'kmpl',
    label: 'Recorded km/L',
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
    label: 'Diesel ₹/km',
    align: 'right',
    render: (r) => (
      <div className="cell-primary">
        {r.costPerKm != null ? formatINR(r.costPerKm, { decimals: 2 }) : '—'}
      </div>
    ),
  },
  {
    key: 'lastBill',
    label: 'Last bill',
    render: (r) => (
      <div className="cell-primary">{r.lastRefuelAt ? formatDateIST(r.lastRefuelAt) : '—'}</div>
    ),
  },
];

const billKpis = (summary) => [
  { label: 'Fuel spend', value: formatINR(summary.totalFuelCost), icon: IndianRupee },
  {
    label: 'Diesel billed',
    value: formatLitres(summary.totalDieselLiters, { decimals: 0 }),
    icon: Fuel,
    tone: 'teal',
  },
  {
    label: 'Distance in cycles',
    value: formatKm(summary.totalDistanceKm),
    icon: Route,
    tone: 'violet',
  },
  {
    label: 'Recorded mileage',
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
  const gap = sensorGapNotice(meta);
  const age = reportDataAge(meta.dataAsOf);
  const bills =
    age.level === 'none'
      ? 'No fuel bill has been logged yet.'
      : `Latest fuel bill: ${formatDateIST(meta.dataAsOf)} (${daysAgoLabel(age.days)}).`;
  return (
    <p className="vrpt-note" role="status">
      {gap ? <span className="is-warn">{gap} </span> : null}
      {sensorFirst ? (
        <span>
          Distance, diesel burned and mileage are sensor readings
          {range.from && range.to ? ` for ${periodLabel(range)}` : ''}. Diesel billed and recorded
          km/L come from fuel bills.{' '}
        </span>
      ) : null}
      <span className={age.level === 'fresh' ? '' : 'is-warn'}>{bills}</span>
    </p>
  );
}

const VehicleReport = () => {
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

  const columns = sensorFirst ? sensorColumns(meta.sensor?.days) : billColumns(meta);
  const kpis = !summary
    ? null
    : sensorFirst
      ? vehicleSensorKpis(summary.sensor).map((kpi) => ({
          ...kpi,
          icon: KPI_ICONS[kpi.key],
          tone: kpi.tone === 'warn' ? 'orange' : 'blue',
        }))
      : billKpis(summary);

  return (
    <ReportFrame
      compact
      className="vrpt"
      title="Vehicle Report"
      subtitle="What each truck's sensors measured, with its fuel bills beside them"
      filters={
        <ReportFilterBar
          compact
          defaultDates={VEHICLE_REPORT_DEFAULT_DATES}
          searchPlaceholder="Search vehicle or driver"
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
          summary={`${rangeLabel(page, VEHICLE_REPORT_PAGE_SIZE, meta.total)} vehicles`}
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
                title: 'Distance by truck',
                unit: 'km',
                note: meta.total > rows.length ? 'Showing the current report page.' : undefined,
                points: rows.map((row) => ({
                  label: row.registrationNumber,
                  value: row.sensorDistanceKm,
                  details: [
                    ['Diesel burned', row.sensorFuelL, 'L'],
                    ['Mileage', row.sensorKmPerL, 'km/L'],
                  ],
                })),
              }
            : {
                title: 'Fuel spend by truck',
                unit: '₹',
                note: meta.total > rows.length ? 'Showing the current report page.' : undefined,
                points: rows.map((row) => ({
                  label: row.registrationNumber,
                  value: row.totalFuelCost,
                  details: [
                    ['Diesel added', row.totalDieselLiters, 'L'],
                    ['AdBlue added', row.totalAdBlueLiters, 'L'],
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
        emptyTitle="No truck matches these filters"
        emptyHint="Clear the search or choose another manufacturer or location."
      />
    </ReportFrame>
  );
};

export default VehicleReport;
