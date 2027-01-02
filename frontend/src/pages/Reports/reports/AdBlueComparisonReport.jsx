import React, { useMemo } from 'react';
import CellHint from '../../../components/ui/CellHint';
import DataTable from '../../../components/ui/DataTable';
import ExportButton from '../../../components/ui/ExportButton';
import useApi from '../../../hooks/useApi';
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
function buildColumns({ withSensorFills, lowPercent }) {
  return [
    {
      key: 'truck',
      label: 'Truck',
      render: (row) => <Cell label="Truck" cell={truckCell(row)} kind="plate" />,
    },
    number('used', 'DEF used (L)', usedCell),
    withSensorFills ? number('fills', 'Sensor fills (L)', fillsCell) : null,
    number('logged', 'Logged manually (L)', loggedCell, true),
    number('tank', 'Tank now', (row) => tankCell(row, lowPercent)),
    {
      key: 'reading',
      label: 'Last reading',
      render: (row) => <Cell label="Last reading" cell={readingCell(row)} kind="text" />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => {
        const status = statusOf(row, lowPercent);
        return (
          <CellHint
            label="Status"
            details={status.details}
            ariaLabel={`Status: ${status.label}. ${status.details.join('. ')}`}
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
    () => buildColumns({ withSensorFills, lowPercent }),
    [withSensorFills, lowPercent],
  );
  const note = adblueNote(meta, summary);

  return (
    <ReportFrame
      compact
      className="abrpt"
      title="AdBlue Report"
      subtitle="AdBlue each truck used and the fills its tank sensor saw, with the top-ups logged by hand beside them."
      filters={
        <ReportFilterBar
          compact
          defaultDates={ADBLUE_DEFAULT_DATES}
          searchPlaceholder="Search truck"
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
      kpis={adblueKpis(summary, response?.methodology)}
      footer={
        <ReportFooter
          summary={`${rangeLabel(page, ADBLUE_PAGE_SIZE, total)} ${total === 1 ? 'truck' : 'trucks'}`}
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
        error={error ? 'Couldn’t load the AdBlue figures.' : null}
        onRetry={refetch}
        showing={rows.length}
        total={total}
        activeFilters={activeCount}
        emptyTitle="No DEF reading or AdBlue top-up in these dates"
        emptyHint="A truck appears when its DEF sensors report or a top-up is logged for it. Widen the dates or clear the search."
      />
    </ReportFrame>
  );
};

export default AdBlueComparisonReport;
