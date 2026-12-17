import ManufacturerFilter from '../../../components/filters/ManufacturerFilter';
import useManufacturerFilter from '../../../hooks/useManufacturerFilter';
import { useMemo, useState } from 'react';
import { AlertTriangle, Briefcase, CheckCircle2, IndianRupee } from 'lucide-react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { dailyGaps, dated } from '@/components/operationalCharts/chartData';
import ExportButton from '../../../components/ui/ExportButton';
import useApi from '../../../hooks/useApi';
import { ReportsService } from '../ReportsService.js';
import { buildFilteredReportFile } from '../../../utils/reportCsvExport';
import { formatINR } from '../../../utils/formatters';
import { unattributedKmOf, useRunningCostColumns } from './useRunningCostColumns.jsx';
import { costCell, runningCostTotals } from './runningCostTotals';
import ReportFrame, {
  ReportClear,
  ReportDateRange,
  ReportFooter,
  ReportSearch,
  ReportSelect,
} from './ReportFrame';
import { VehiclePicker } from './ReportEntityPicker';
import { matchesSearch, pageCount, pageSlice } from './reportFilters';
import useReportPage from './useReportPage';
import {
  buildTripFilterParams,
  defaultTripRange,
  exportTripReport,
  newestFirst,
  notCostedNote,
  rangeFilterCount,
  tripReportSummary,
} from './tripReportsUtils';

const DEFAULT_GROUP = 'vehicle';
const GROUP_OPTIONS = [
  { value: 'vehicle', label: 'By vehicle' },
  { value: 'hub', label: 'By hub' },
  { value: 'driver', label: 'By driver' },
  { value: 'day', label: 'By day' },
];
const GROUP_NOUN = { vehicle: 'vehicles', hub: 'hubs', driver: 'drivers', day: 'days' };

// For a searched export, built from the rows on screen (the server's /export
// cannot apply the search box). Same columns as the server file, plus unattributed km.
// eslint-disable-next-line react-refresh/only-export-components -- the export columns are tested directly
export const EXPORT_COLUMNS = [
  ['Group', (r) => r.label || r.key],
  ['Trips', (r) => r.trips],
  ['Approach (Km)', (r) => r.kmApproach],
  ['Laden (Km)', (r) => r.kmLaden],
  ['Return (Km)', (r) => r.kmReturn],
  ['Unattributed (Km)', unattributedKmOf],
  ['Empty Share (%)', (r) => r.emptySharePct],
  ['Fuel (L)', (r) => r.fuelL],
  ['Fuel (Rs)', (r) => costCell(r.fuelInr)],
  ['Wear (Rs)', (r) => costCell(r.wearInr)],
  ['Business (Rs)', (r) => costCell(r.businessCostInr)],
  ['Approved Non-Business (Rs)', (r) => costCell(r.nonBusinessCostInr)],
  ['Deviation (Rs)', (r) => costCell(r.deviationCostInr)],
  ['Deviation Share (%)', (r) => r.deviationSharePct],
  ['Total (Rs)', (r) => costCell(r.totalCostInr)],
];

/** A KPI hint with the rows the total leaves out, when it leaves any out. */
const hintWith = (text, missing) => {
  const note = notCostedNote(missing);
  return note ? `${text} · ${note}` : text;
};

const RunningCostReport = () => {
  const { manufacturer, setManufacturer } = useManufacturerFilter();
  const [range, setRange] = useState(defaultTripRange);
  const [search, setSearch] = useState('');
  const [vehicleId, setVehicleId] = useState('all');
  const [groupBy, setGroupBy] = useState(DEFAULT_GROUP);

  const params = useMemo(
    () => buildTripFilterParams({ ...range, manufacturer, vehicleId, groupBy }),
    [range, manufacturer, vehicleId, groupBy],
  );
  const paramsKey = JSON.stringify(params);
  const {
    data: response,
    loading,
    error,
    refetch,
  } = useApi((signal) => ReportsService.getRunningCost(params, signal), [paramsKey], {
    scopeKey: manufacturer,
  });

  // Day groups read newest first; the others keep the API's alphabetical order.
  const rows = useMemo(() => {
    if (error) return [];
    const list = response?.data || [];
    return groupBy === 'day' ? newestFirst(list, (r) => r.key) : list;
  }, [response, error, groupBy]);
  const searching = Boolean(search.trim());
  const filtered = useMemo(
    () => rows.filter((r) => matchesSearch(search, [r.label, r.key])),
    [rows, search],
  );
  const { totals: computedTotals, unknown: notCosted } = useMemo(
    () => runningCostTotals(filtered),
    [filtered],
  );
  // The server's totals, recomputed for a searched subset.
  const totals = !searching && response?.summary ? response.summary : computedTotals;
  const columns = useRunningCostColumns(groupBy);

  const [page, setPage] = useReportPage(`${paramsKey}|${search.trim()}`);
  const pageRows = pageSlice(filtered, page);

  const defaults = defaultTripRange();
  const activeFilters =
    (manufacturer ? 1 : 0) +
    rangeFilterCount(range, defaults) +
    (search ? 1 : 0) +
    (vehicleId !== 'all' ? 1 : 0) +
    (groupBy !== DEFAULT_GROUP ? 1 : 0);

  const kpis = [
    {
      label: 'Total cost',
      value: formatINR(totals.totalCostInr),
      icon: IndianRupee,
      hint: hintWith('Business + approved non-business + deviation', notCosted.totalCostInr),
    },
    {
      label: 'Business',
      value: formatINR(totals.businessCostInr),
      icon: Briefcase,
      tone: 'teal',
      hint: hintWith('Approach, laden and return running of the trips', notCosted.businessCostInr),
    },
    {
      label: 'Non-business',
      value: formatINR(totals.nonBusinessCostInr),
      icon: CheckCircle2,
      tone: 'green',
      hint: hintWith('Approved non-business movement', notCosted.nonBusinessCostInr),
    },
    {
      label: 'Deviation',
      value: formatINR(totals.deviationCostInr),
      icon: AlertTriangle,
      tone: 'red',
      hint: hintWith('Unapproved deviations', notCosted.deviationCostInr),
    },
  ];

  return (
    <ReportFrame
      title="Running Cost"
      subtitle="Cost of running the fleet — business, non-business and deviation, by vehicle / hub / driver / day"
      filters={
        <>
          <ReportDateRange from={range.from} to={range.to} onChange={setRange} />
          <ManufacturerFilter value={manufacturer} onChange={setManufacturer} />
          <VehiclePicker value={vehicleId} onChange={setVehicleId} />
          <ReportSearch value={search} onChange={setSearch} placeholder="Search group" />
          <ReportSelect
            label="Group by"
            value={groupBy}
            onChange={setGroupBy}
            options={GROUP_OPTIONS}
          />
          <ReportClear
            active={activeFilters > 0}
            onClear={() => {
              setRange(defaultTripRange());
              setSearch('');
              setManufacturer('');
              setVehicleId('all');
              setGroupBy(DEFAULT_GROUP);
            }}
          />
        </>
      }
      actions={
        <ExportButton
          buttonClass="rpt-btn"
          onExport={(extension) =>
            exportTripReport({
              extension,
              clientRows: searching ? filtered : null,
              columns: EXPORT_COLUMNS,
              endpoint: '/api/reports/running-cost/export',
              params,
              filenamePrefix: 'running_cost_report',
              errorMessage: 'Could not export running-cost report.',
            })
          }
          email={
            searching
              ? {
                  label: 'Running cost report',
                  // The server export cannot apply the search box, so the
                  // mailed file is the one the download builds: the filtered
                  // rows, the same columns.
                  buildFile: () =>
                    buildFilteredReportFile({
                      headers: EXPORT_COLUMNS.map(([header]) => header),
                      rows: filtered,
                      mapRow: (row) => EXPORT_COLUMNS.map(([, valueOf]) => valueOf(row) ?? ''),
                      filenamePrefix: 'running_cost_report',
                      extension: 'xlsx',
                    }),
                }
              : {
                  label: 'Running cost report',
                  report: 'running-cost',
                  params: { ...params, format: 'xlsx' },
                }
          }
          disabled={!filtered.length}
        />
      }
      kpis={response && !error ? kpis : null}
    >
      <OperationalTable
        tableFooter={
          <ReportFooter
            summary={tripReportSummary({
              page,
              total: filtered.length,
              noun: GROUP_NOUN[groupBy] || 'groups',
              truncated: Boolean(response?.truncated),
              capNoun: 'trips',
            })}
            page={page}
            totalPages={pageCount(filtered.length)}
            onPage={setPage}
          />
        }
        charts={() => [
          groupBy === 'day'
            ? {
                type: 'area',
                title: 'Daily running cost',
                unit: '₹',
                points: dailyGaps(
                  dated(
                    filtered,
                    (row) => row.key,
                    (row) => row.totalCostInr,
                    (row) => [
                      ['Business', row.businessCostInr, '₹'],
                      ['Approved non-business', row.nonBusinessCostInr, '₹'],
                      ['Deviation', row.deviationCostInr, '₹'],
                    ],
                  ),
                ),
              }
            : {
                title: 'Running cost by ' + groupBy,
                unit: '₹',
                points: filtered.map((row) => ({
                  label: row.label || row.key,
                  value: row.totalCostInr,
                  details: [
                    ['Deviation cost', row.deviationCostInr, '₹'],
                    ['Trips', row.trips],
                  ],
                })),
              },
        ]}
        columns={columns}
        rows={pageRows}
        rowKey={(r) => r.key}
        loading={loading}
        error={error}
        onRetry={refetch}
        showing={pageRows.length}
        total={filtered.length}
        activeFilters={activeFilters}
        emptyTitle="No running-cost rows"
        emptyHint="Try widening the date range, clearing the search or changing the grouping."
      />
    </ReportFrame>
  );
};

export default RunningCostReport;
