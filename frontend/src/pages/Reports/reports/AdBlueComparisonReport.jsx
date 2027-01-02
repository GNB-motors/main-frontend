import React, { useMemo } from 'react';
import CellHint from '../../../components/ui/CellHint';
import DataTable from '../../../components/ui/DataTable';
import ExportButton from '../../../components/ui/ExportButton';
import useApi from '../../../hooks/useApi';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import { ReportsService } from '../ReportsService.js';
import ReportFrame, { ReportFooter } from './ReportFrame';
import ReportFilterBar from './ReportFilterBar';
import {
  ADBLUE_DEFAULT_DATES,
  ADBLUE_EXPORT_PAGE_SIZE,
  ADBLUE_PAGE_SIZE,
  adblueExportColumns,
  adblueExportRow,
  adblueKpis,
  adblueNote,
  fillsCell,
  loggedCell,
  lowPercentOf,
  readingCell,
  sendsSensorFills,
  statusOf,
  tankCell,
  truckCell,
  usedCell,
} from './adblueReportModel';
import { exportFilterMeta } from './fleetReportUtils';
import { rangeLabel } from './reportFilters';
import useReportFilterParams from './useReportFilterParams';
import useReportPage from './useReportPage';
import './AdBlueComparisonReport.css';

/** One value on one line; the tooltip says where it came from. */
function Cell({ label, cell, kind = 'num', manual = false }) {
  const className = [
    kind === 'num' ? 'abrpt-num' : kind === 'plate' ? 'abrpt-plate' : 'abrpt-text',
    manual ? 'is-manual' : '',
    cell.missing ? 'is-missing' : '',
    cell.muted ? 'is-muted' : '',
    cell.warn ? 'is-warn' : '',
    cell.bad ? 'is-bad' : '',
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

/** The two sensor figures first, then what was logged by hand, truck by truck. */
function buildColumns({ withSensorFills, lowPercent, t }) {
  return [
    {
      key: 'truck',
      label: t('colTruck'),
      render: (row) => <Cell label={t('colTruck')} cell={truckCell(row, t)} kind="plate" />,
    },
    number('used', t('colDefUsedL'), (row) => usedCell(row, t)),
    withSensorFills ? number('fills', t('adbColFills'), (row) => fillsCell(row, t)) : null,
    number('logged', t('adbColLogged'), (row) => loggedCell(row, t), true),
    number('tank', t('adbColTank'), (row) => tankCell(row, lowPercent, t)),
    {
      key: 'reading',
      label: t('adbColReading'),
      render: (row) => (
        <Cell label={t('adbColReading')} cell={readingCell(row, undefined, t)} kind="text" />
      ),
    },
    {
      key: 'status',
      label: t('colStatus'),
      render: (row) => {
        const status = statusOf(row, lowPercent, t);
        return (
          <CellHint
            label={t('colStatus')}
            details={status.details}
            ariaLabel={`${t('colStatus')}: ${status.label}. ${status.details.join('. ')}`}
            align="start"
          >
            <span className={`status-chip status-chip--${status.tone}`}>{status.label}</span>
          </CellHint>
        );
      },
    },
  ].filter(Boolean);
}

/** How fresh the readings are and which columns are empty for a reason, in one line. */
function SourceNote({ note }) {
  return (
    <p className="rpt-note" role="status">
      {note.reading ? (
        <span className={note.reading.warn ? 'is-warn' : ''}>{note.reading.text} </span>
      ) : null}
      {note.gaps.length ? <span>{note.gaps.join(' ')}</span> : null}
    </p>
  );
}

/**
 * Reports → AdBlue Report: per truck, the AdBlue its engine used and the fills
 * its DEF tank sensor saw, with the top-ups logged by hand in one column
 * beside them (GET /api/adblue-logs/comparison).
 */
const AdBlueComparisonReport = () => {
  const { t, lang } = useCopy(REPORTS_COPY);
  // Filters live in the URL (see <ReportFilterBar/>), so a filtered view can be shared as a link.
  const { filters, range, requestParams, activeCount } = useReportFilterParams({
    defaultDates: ADBLUE_DEFAULT_DATES,
  });
  const filterKey = JSON.stringify(requestParams);
  const [page, setPage] = useReportPage(filterKey);

  const {
    data: response,
    loading,
    error,
    refetch,
  } = useApi(
    (signal) =>
      ReportsService.getAdBlueComparison(
        { ...requestParams, page, limit: ADBLUE_PAGE_SIZE },
        signal,
      ),
    [filterKey, page],
    { scopeKey: filters.manufacturer },
  );

  const rows = response?.data || [];
  const summary = response?.summary || null;
  const meta = response?.meta || null;
  const total = meta?.total ?? 0;
  const withSensorFills = sendsSensorFills(summary);
  const lowPercent = lowPercentOf(response?.methodology);
  const columns = useMemo(
    () => buildColumns({ withSensorFills, lowPercent, t }),
    // `t` is a new function on every render; the language is what changes its words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [withSensorFills, lowPercent, lang],
  );
  const note = adblueNote(meta, summary, undefined, t);

  return (
    <ReportFrame
      compact
      className="abrpt"
      title={t('adbTitle')}
      subtitle={t('adbSubtitle')}
      filters={
        <ReportFilterBar
          compact
          defaultDates={ADBLUE_DEFAULT_DATES}
          searchPlaceholder={t('adbSearch')}
          showVehicle={false}
          showDriver={false}
        />
      }
      actions={
        <ExportButton
          columns={adblueExportColumns(withSensorFills)}
          filename="adblue-report"
          buttonClass="rpt-btn"
          email={{ label: 'AdBlue report' }}
          fetchAll={async () => {
            const all = await ReportsService.fetchAllReportRows(
              ReportsService.getAdBlueComparison,
              requestParams,
              { limit: ADBLUE_EXPORT_PAGE_SIZE },
            );
            return all.map((row) => adblueExportRow(row, lowPercent));
          }}
          meta={{
            filters: exportFilterMeta({
              from: range.from,
              to: range.to,
              manufacturer: filters.manufacturer,
              entityLabel: requestParams.search ? `“${requestParams.search}”` : null,
            }),
          }}
          disabled={!total}
        />
      }
      notice={note ? <SourceNote note={note} /> : null}
      kpis={adblueKpis(summary, response?.methodology, t)}
      footer={
        <ReportFooter
          summary={t(total === 1 ? 'adbFooterOne' : 'adbFooterMany', {
            range: rangeLabel(page, ADBLUE_PAGE_SIZE, total, t),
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
        rowKey={(row) => row.vehicleId}
        loading={loading && !response}
        error={error ? t('adbLoadFail') : null}
        onRetry={refetch}
        showing={rows.length}
        total={total}
        activeFilters={activeCount}
        emptyTitle={t('adbEmptyTitle')}
        emptyHint={t('adbEmptyHint')}
      />
    </ReportFrame>
  );
};

export default AdBlueComparisonReport;
