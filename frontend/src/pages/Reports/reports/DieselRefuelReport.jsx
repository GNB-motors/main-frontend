import React, { useEffect, useMemo, useState } from 'react';
import ManufacturerFilter from '../../../components/filters/ManufacturerFilter';
import CellHint from '../../../components/ui/CellHint';
import DataTable from '../../../components/ui/DataTable';
import ExportButton from '../../../components/ui/ExportButton';
import StatusChip from '../../../components/ui/StatusChip';
import { toneOf } from '../../../lib/vocabulary';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import { useFeatureFlags } from '../../../contexts/FeatureFlagsContext';
import { useApi } from '../../../hooks/useApi';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import useManufacturerFilter from '../../../hooks/useManufacturerFilter';
import { formatNum } from '../../../utils/formatters';
import { getUserRole } from '../../../utils/session.js';
import RefuelDetailDrawer from '../../Mileage/components/RefuelDetailDrawer';
import { MileageApi } from '../../Mileage/mileageApi';
import { drawerFromLiveRow, mapUnifiedRow } from '../../Mileage/refuelRows';
import { ReportsService } from '../ReportsService.js';
import ReportFrame, {
  ReportClear,
  ReportDateRange,
  ReportFooter,
  ReportSearch,
  ReportSelect,
} from './ReportFrame';
import { DIESEL_EXPORT_COLUMNS, DIESEL_EXPORT_PAGE_SIZE, dieselExportRow } from './dieselExport';
import {
  ALL_FILLS,
  DIESEL_PAGE_SIZE,
  RESULT_KEY,
  allFillsCount,
  amountCell,
  billCell,
  closedWithoutBill,
  dieselKpis,
  dieselNote,
  driverCell,
  gapCell,
  odometerCell,
  pageHasBill,
  pumpCell,
  rateCell,
  resultDetails,
  resultLabel,
  resultOptions,
  tankCell,
  truckCell,
  whenCell,
} from './dieselReportModel';
import { exportFilterMeta } from './fleetReportUtils';
import { istDaysAgo, istToday, rangeLabel } from './reportFilters';
// The fill drawer is the hub's own and is styled by the hub's sheet.
import '../../Mileage/MileagePage.css';
import './DieselReport.css';

// The last 30 IST days, today included — the hub's default window.
const defaultRange = () => ({ from: istDaysAgo(29), to: istToday() });

/** One value on one line; the tooltip says where it came from. */
function Cell({ label, cell, kind = 'num', manual = false }) {
  const className = [
    kind === 'num' ? 'drpt-num' : kind === 'plate' ? 'drpt-plate' : 'drpt-text',
    manual ? 'is-manual' : '',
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
      {cell.text}
    </CellHint>
  );
}

const number = (key, label, build, manual = false) => ({
  key,
  label,
  align: 'right',
  render: (row) => <Cell label={label} cell={build(row)} manual={manual} />,
});

/** The result chip: the product's own tone, the words in the app language. */
function ResultChip({ row, t }) {
  if (closedWithoutBill(row)) {
    return <span className="status-chip status-chip--inert">{resultLabel(row, t)}</span>;
  }
  // A result this report has no words for falls back to the shared chip.
  if (!RESULT_KEY[row.result]) return <StatusChip group="refuel" value={row.result} />;
  return (
    <span className={`status-chip status-chip--${toneOf('refuel', row.result)}`}>
      {resultLabel(row, t)}
    </span>
  );
}

/** The tank figure first, then what the bill says, fill by fill. */
const buildColumns = (t) => [
  {
    key: 'truck',
    label: t('colTruck'),
    render: (row) => <Cell label={t('colTruck')} cell={truckCell(row, t)} kind="plate" />,
  },
  {
    key: 'when',
    label: t('dslColWhen'),
    sortKey: 'at',
    sortable: true,
    render: (row) => <Cell label={t('dslColWhen')} cell={whenCell(row, t)} kind="text" />,
  },
  number('tank', t('dslColTank'), (row) => tankCell(row, t)),
  number('bill', t('dslColBill'), (row) => billCell(row, t), true),
  number('gap', t('dslColGap'), (row) => gapCell(row, t)),
  {
    key: 'result',
    label: t('colResult'),
    render: (row) => {
      const details = resultDetails(row, t);
      return (
        <CellHint
          label={t('colResult')}
          details={details}
          ariaLabel={`${t('colResult')}: ${resultLabel(row, t) || t('dslNone')}. ${details.join('. ')}`}
          align="start"
        >
          <ResultChip row={row} t={t} />
        </CellHint>
      );
    },
  },
  {
    key: 'pump',
    label: t('dslColPump'),
    render: (row) => <Cell label={t('dslColPump')} cell={pumpCell(row, t)} kind="text" />,
  },
  {
    key: 'driver',
    label: t('colDriver'),
    render: (row) => <Cell label={t('colDriver')} cell={driverCell(row, t)} kind="text" />,
  },
  number('rate', t('dslColRate'), (row) => rateCell(row, t), true),
  number('amount', t('dslColAmount'), (row) => amountCell(row, t), true),
  number('odometer', t('dslColOdometer'), (row) => odometerCell(row, t)),
];

const BILL_ONLY_COLUMNS = new Set(['driver', 'rate', 'amount']);

/** How far behind the bills are and what the list leaves out, in one line. */
function SourceNote({ meta }) {
  const { t } = useCopy(REPORTS_COPY);
  const note = dieselNote(meta, undefined, t);
  if (!note) return null;
  return (
    <p className="rpt-note" role="status">
      {note.bills ? (
        <span className={note.bills.warn ? 'is-warn' : ''}>{note.bills.text} </span>
      ) : null}
      {note.leftOut ? <span>{note.leftOut}</span> : null}
    </p>
  );
}

/**
 * Reports → Diesel Report: every diesel fill of GET /api/fuel-logs/unified,
 * the tank sensor's litres first and the bill's beside them.
 */
export default function DieselRefuelReport() {
  const { t, lang } = useCopy(REPORTS_COPY);
  const { canAccess } = useFeatureFlags();
  const manages = ['OWNER', 'MANAGER'].includes(getUserRole());
  const { manufacturer, setManufacturer } = useManufacturerFilter();
  const [range, setRange] = useState(defaultRange);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [status, setStatus] = useState(ALL_FILLS);
  const [newestFirst, setNewestFirst] = useState(true);
  const [page, setPage] = useState(1);
  const [drawerDetail, setDrawerDetail] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Everything but the page: what an export of this view asks for.
  const query = useMemo(
    () => ({
      fuelType: 'DIESEL',
      search: debouncedSearch || undefined,
      status: status !== ALL_FILLS ? status : undefined,
      // desc is the API default; only the non-default goes on the wire.
      sort: newestFirst ? undefined : 'asc',
    }),
    [debouncedSearch, status, newestFirst],
  );
  const feedRange = useMemo(() => ({ ...range, manufacturer }), [range, manufacturer]);

  // A new search, result, range or order is a new list: back to page 1 in the same render.
  const listKey = JSON.stringify([feedRange, query]);
  const [pagedKey, setPagedKey] = useState(listKey);
  if (pagedKey !== listKey) {
    setPagedKey(listKey);
    setPage(1);
  }
  useEffect(() => {
    setDrawerDetail(null);
  }, [manufacturer]);

  const { data, loading, error, refetch } = useApi(
    (signal) =>
      MileageApi.unifiedFeed(feedRange, { page, limit: DIESEL_PAGE_SIZE, ...query }, signal),
    [listKey, page, refreshKey],
    { scopeKey: manufacturer },
  );

  const rows = useMemo(() => (data?.data || []).map(mapUnifiedRow), [data]);
  const meta = data?.meta || null;
  const total = meta?.total ?? 0;
  const columns = useMemo(
    () => {
      const all = buildColumns(t);
      return pageHasBill(rows) ? all : all.filter((c) => !BILL_ONLY_COLUMNS.has(c.key));
    },
    // `t` is a new function on every render; the language is what changes its words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, lang],
  );

  const defaults = defaultRange();
  const activeFilters =
    (manufacturer ? 1 : 0) +
    (range.from !== defaults.from ? 1 : 0) +
    (range.to !== defaults.to ? 1 : 0) +
    (search ? 1 : 0) +
    (status !== ALL_FILLS ? 1 : 0);

  return (
    <ReportFrame
      compact
      className="drpt"
      title={t('dslTitle')}
      subtitle={t('dslSubtitle')}
      filters={
        <>
          <ReportDateRange from={range.from} to={range.to} onChange={setRange} />
          <ManufacturerFilter value={manufacturer} onChange={setManufacturer} />
          <ReportSelect
            label={t('colResult')}
            value={status}
            onChange={setStatus}
            options={resultOptions(meta, t)}
            width={200}
          />
          <ReportSearch value={search} onChange={setSearch} placeholder={t('dslSearch')} />
          <ReportClear
            active={activeFilters > 0}
            onClear={() => {
              setRange(defaultRange());
              setSearch('');
              setManufacturer('');
              setStatus(ALL_FILLS);
            }}
          />
        </>
      }
      actions={
        <ExportButton
          columns={DIESEL_EXPORT_COLUMNS}
          filename="diesel-report"
          buttonClass="rpt-btn"
          email={{ label: 'Diesel report' }}
          fetchAll={async () => {
            const all = await ReportsService.fetchAllReportRows(
              (params) => MileageApi.unifiedFeed(feedRange, params),
              query,
              { limit: DIESEL_EXPORT_PAGE_SIZE },
            );
            return all.map((row) => dieselExportRow(mapUnifiedRow(row)));
          }}
          meta={{
            filters: exportFilterMeta({
              ...range,
              manufacturer,
              entityLabel: search.trim() ? `“${search.trim()}”` : null,
            }),
          }}
          disabled={!total}
        />
      }
      notice={dieselNote(meta) ? <SourceNote meta={meta} /> : null}
      kpis={dieselKpis(meta, t)}
      footer={
        <ReportFooter
          summary={t(total === 1 ? 'dslFooterOne' : 'dslFooterMany', {
            range: rangeLabel(page, DIESEL_PAGE_SIZE, total, t),
          })}
          page={page}
          totalPages={meta?.totalPages || 1}
          onPage={setPage}
        />
      }
    >
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={loading && !data}
        error={error ? t('dslLoadFail') : null}
        onRetry={refetch}
        sortBy="at"
        sortOrder={newestFirst ? 'desc' : 'asc'}
        onSort={() => setNewestFirst((current) => !current)}
        showing={rows.length}
        total={total}
        activeFilters={activeFilters}
        onRowClick={(row) => setDrawerDetail(drawerFromLiveRow(row))}
        emptyTitle={status === ALL_FILLS ? t('dslEmptyAll') : t('dslEmptyResult')}
        emptyHint={
          status === ALL_FILLS
            ? t('dslEmptyHintAll')
            : t('dslEmptyHintResult', { n: formatNum(allFillsCount(meta)) })
        }
      />
      <RefuelDetailDrawer
        detail={drawerDetail}
        onClose={() => setDrawerDetail(null)}
        canEdit={canAccess('vehicleActivity') && manages}
        onChanged={() => {
          setDrawerDetail(null);
          setRefreshKey((k) => k + 1);
        }}
      />
    </ReportFrame>
  );
}
