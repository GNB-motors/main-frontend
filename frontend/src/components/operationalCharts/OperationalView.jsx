import { lazy, Suspense, useState } from 'react';
import ViewToggle from './ViewToggle';
import DataTable from '../ui/DataTable';
import './operationalCharts.css';

const ChartPanel = lazy(() => import('./ChartPanel'));

export function OperationalView({
  children,
  charts,
  toolbar,
  chartToolbar,
  chartFooter,
  chartView = null,
  initialMode = 'table',
  loading,
  error,
  onRetry,
  emptyTitle = 'No chart values in this selection',
}) {
  const [mode, setMode] = useState(initialMode);

  return (
    <div className="operational-view">
      <div className="operational-view-controls">
        {toolbar}
        {mode === 'chart' && chartToolbar}
        <ViewToggle mode={mode} onChange={setMode} />
      </div>
      {mode === 'table' ? (
        children
      ) : (
        <div className="operational-chart-panel">
          {error ? (
            <div role="alert">
              <p>Could not load chart data.</p>
              {onRetry && (
                <button type="button" className="pshell-btn" onClick={onRetry}>
                  Try again
                </button>
              )}
            </div>
          ) : loading ? (
            <p role="status">Loading chart data…</p>
          ) : (
            <Suspense fallback={<p role="status">Loading charts…</p>}>
              {chartView || <ChartPanel charts={charts} emptyTitle={emptyTitle} />}
              {chartFooter}
            </Suspense>
          )}
        </div>
      )}
    </div>
  );
}

export default function OperationalTable({
  charts,
  chartView = null,
  tableFooter,
  pagedChart = false,
  viewToolbar,
  ...props
}) {
  return (
    <OperationalView
      charts={charts}
      toolbar={viewToolbar}
      chartToolbar={props.toolbarExtra}
      chartFooter={pagedChart ? props.pagination : null}
      chartView={chartView}
      loading={props.loading}
      error={props.error}
      onRetry={props.onRetry}
      emptyTitle={props.rows?.length ? undefined : props.emptyTitle}
    >
      <DataTable {...props} />
      {tableFooter}
    </OperationalView>
  );
}
