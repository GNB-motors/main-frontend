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
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import { ReportsService } from '../ReportsService.js';
import { formatKm, formatNum } from '../../../utils/formatters';
import { formatDuration } from '../../../utils/redesign/format';
import { exportFilterMeta } from './fleetReportUtils';
import ReportFrame, {
  ReportClear,
  ReportDateRange,
  ReportFooter,
  ReportSearch,
  ReportSelect,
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
  groupTrips,
  isTripGroup,
  loadedMileageDoubt,
  tripFileRow,
  tripGroupColumns,
  tripGroupFileColumns,
  tripGroupFileRow,
  tripGroupNoun,
  tripGroupOptions,
  tripTimeDetails,
  tripTotals,
  unloadedAt,
} from './tripReportModel';
import './TripReport.css';

const DASH = '—';

/** Numbers in the figure font; names on one line, in full on hover or focus. */
const tableColumns = (t) =>
  TRIP_TABLE_COLUMNS.map((column) => {
    const label = t(column.labelKey);
    return {
      ...column,
      label,
      render: (row) => {
        const value = column.render(row);
        if (value === DASH) return <span className="trpt-missing">{DASH}</span>;
        if (column.key === 'minutes') {
          const details = tripTimeDetails(row, t);
          return (
            <CellHint
              label={label}
              value={value}
              details={details}
              ariaLabel={`${label}: ${value}. ${details.join('. ')}`}
            >
              <span className="trpt-num">{value}</span>
            </CellHint>
          );
        }
        const doubt = column.key === 'mileageKmPerL' ? loadedMileageDoubt(row, t) : null;
        if (doubt) {
          return (
            <CellHint
              label={label}
              value={value}
              details={[doubt]}
              ariaLabel={`${label}: ${value}. ${doubt}`}
            >
              <span className="trpt-num is-warn">{value}</span>
            </CellHint>
          );
        }
        if (column.number) return <span className="trpt-num">{value}</span>;
        if (!column.clip) return value;
        // A turnaround with no name is said in words, in the app language.
        const unnamed = value === UNNAMED_TURNAROUND;
        const shown = unnamed ? t('trpUnnamed') : value;
        const details = unnamed ? [t('trpUnnamedHint')] : [shown];
        return (
          <CellHint label={label} details={details} ariaLabel={`${label}: ${details.join('. ')}`}>
            <span className={`trpt-clip trpt-clip--${column.key}`}>{shown}</span>
          </CellHint>
        );
      },
    };
  });

/** The rolled-up table: one line per vehicle, day or loading place. */
const groupTableColumns = (groupBy, t) =>
  tripGroupColumns(groupBy, t).map((column) => ({
    key: column.key,
    label: column.label,
    align: column.number ? 'right' : 'left',
    render: (group) => {
      const value = column.value(group);
      const shown = column.show ? column.show(value) : (value ?? DASH);
      const details = column.hint ? column.hint(group) : null;
      const className =
        shown === DASH
          ? 'trpt-missing'
          : column.number
            ? 'trpt-num'
            : `trpt-group${column.clip ? ' trpt-clip trpt-clip--group' : ''}`;
      if (!details && !column.clip) return <span className={className}>{shown}</span>;
      const said = details || [shown];
      return (
        <CellHint
          label={column.label}
          details={said}
          ariaLabel={`${column.label}: ${shown}. ${said.join('. ')}`}
        >
          <span className={className}>{shown}</span>
        </CellHint>
      );
    },
  }));

// Old Running Cost and Non-Business links land here, rolled up by vehicle.
const ROLLED_UP_LINKS = ['runningCost', 'nonBusiness'];

/**
 * Every finished trip: where it loaded, where it unloaded, when, and how far
 * (?report=trips). "Show" rolls the same trips up by vehicle, day or loading place.
 */
export default function TripReport() {
  const { t, lang } = useCopy(REPORTS_COPY);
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
  const [groupBy, setGroupBy] = useState(() =>
    ROLLED_UP_LINKS.includes(searchParams.get('report')) ? 'vehicle' : 'trip',
  );
  const grouped = isTripGroup(groupBy);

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
  // `t` is a new function on every render; the language is what changes its words.
  /* eslint-disable react-hooks/exhaustive-deps */
  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        const to = unloadedAt(r);
        return matchesSearch(search, [
          r.vehicleNumber,
          r.driverName,
          r.from,
          to,
          // The table prints an unnamed turnaround in the app language.
          to === UNNAMED_TURNAROUND ? t('trpUnnamed') : null,
        ]);
      }),
    [rows, search, lang],
  );
  const groups = useMemo(
    () => (grouped ? groupTrips(filtered, groupBy, t) : []),
    [grouped, filtered, groupBy, lang],
  );
  // The file is English in every app language: its groups are named in English.
  const fileGroups = useMemo(
    () => (grouped ? groupTrips(filtered, groupBy) : []),
    [grouped, filtered, groupBy],
  );
  const list = grouped ? groups : filtered;
  const fileColumns = grouped ? tripGroupFileColumns(groupBy) : TRIP_FILE_COLUMNS;
  const fileRows = useMemo(
    () => (grouped ? fileGroups.map(tripGroupFileRow(groupBy)) : filtered.map(tripFileRow)),
    [grouped, fileGroups, groupBy, filtered],
  );
  const filename = grouped ? `trip-report-by-${groupBy}` : 'trip-report';
  const totals = useMemo(() => tripTotals(filtered), [filtered]);
  const columns = useMemo(
    () => (grouped ? groupTableColumns(groupBy, t) : tableColumns(t)),
    [grouped, groupBy, lang],
  );
  /* eslint-enable react-hooks/exhaustive-deps */

  const [page, setPage] = useReportPage(`${paramsKey}|${search.trim()}|${groupBy}`);
  const pageRows = pageSlice(list, page, TRIP_REPORT_PAGE_SIZE);
  // A vehicle or a loading place opens its own trips; a day has no search to open.
  const openGroup = (group) => {
    if (!group.named) return;
    setSearch(group.label);
    setGroupBy('trip');
  };
  const openRow = !grouped
    ? (r) => navigate(`/auto-trips/${r.autoTripId}`)
    : groupBy === 'day'
      ? null
      : openGroup;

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
      key: 'trips',
      label: t('trpKpiFinished'),
      value: formatNum(totals.trips),
      note: t(totals.trucks === 1 ? 'truckOne' : 'truckMany', { n: formatNum(totals.trucks) }),
      icon: Waypoints,
    },
    {
      key: 'loaded',
      label: t('trpLoadedKm'),
      value: formatKm(totals.km),
      icon: Route,
      tone: 'violet',
      hint: t('trpKpiLoadedHint'),
    },
    {
      key: 'empty',
      label: t('trpKpiEmpty'),
      value: formatKm(totals.emptyKm),
      note:
        totals.emptySharePct == null
          ? null
          : t('trpKpiEmptyNote', {
              pct: totals.emptySharePct,
              n: formatNum(totals.emptyTrips),
            }),
      icon: Truck,
      tone: 'teal',
      hint: t('trpKpiEmptyHint', {
        n: formatNum(totals.emptyTrips),
        total: formatNum(totals.trips),
      }),
    },
    {
      key: 'typical',
      label: t('trpTypical'),
      value: totals.typicalMin == null ? '—' : formatDuration(totals.typicalMin),
      icon: Clock,
      tone: 'orange',
      hint: t('trpKpiTypicalHint'),
    },
  ];

  return (
    <ReportFrame
      compact
      className="trpt"
      title={t('trpTitle')}
      back={<TripReturnButton />}
      subtitle={t('trpSubtitle')}
      filters={
        <>
          <ReportDateRange from={range.from} to={range.to} onChange={setRange} />
          <ManufacturerFilter value={manufacturer} onChange={setManufacturer} />
          {/* The search box finds a truck by its number. The picker shows only for a
              truck a link pinned (the Trips page), so that filter can be seen and cleared. */}
          {vehicleId !== ALL ? (
            <VehiclePicker
              value={vehicleId}
              valueLabel={vehicleId === linked.vehicle ? linked.vehicleLabel : undefined}
              onChange={setVehicleId}
            />
          ) : null}
          <ReportSearch value={search} onChange={setSearch} placeholder={t('trpSearch')} />
          <ReportSelect
            label={t('trpShow')}
            value={groupBy}
            onChange={setGroupBy}
            options={tripGroupOptions(t)}
            width={150}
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
            columns={fileColumns}
            rows={fileRows}
            filename={filename}
            meta={meta}
            buttonClass="rpt-btn"
            disabled={!filtered.length}
          />
          <ExportButton
            columns={fileColumns}
            rows={fileRows}
            filename={filename}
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
            total: list.length,
            noun: grouped ? tripGroupNoun(groupBy, t) : t('trpNounTrips'),
            truncated: Boolean(response?.truncated),
            capNoun: t('trpNounTrips'),
            pageSize: TRIP_REPORT_PAGE_SIZE,
            t,
          })}
          page={page}
          totalPages={pageCount(list.length, TRIP_REPORT_PAGE_SIZE)}
          onPage={setPage}
        />
      }
    >
      <DataTable
        columns={columns}
        rows={pageRows}
        rowKey={(r) => (grouped ? r.key : r.autoTripId)}
        loading={loading}
        error={error}
        onRetry={refetch}
        showing={pageRows.length}
        total={list.length}
        activeFilters={activeFilters}
        onRowClick={openRow}
        emptyTitle={t('trpEmptyTitle')}
        emptyHint={t('trpEmptyHint')}
      />
    </ReportFrame>
  );
}
