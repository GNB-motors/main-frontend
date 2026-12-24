import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Gauge,
  Clock,
  Inbox,
  User,
  PencilLine,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { formatDateRange, fmtLitres, fmtDuration } from './formatIST';
import ErrorCard from '../../components/redesign/ErrorCard';
import DataTable from '../../components/ui/DataTable';
import EnterprisePagination from '../../components/ui/EnterprisePagination';

function comparisonValues(rec) {
  const reg = rec.vehicleId?.registrationNumber || rec.vehicleNumber || '—';
  const driver = rec.driverId
    ? `${rec.driverId.firstName || ''} ${rec.driverId.lastName || ''}`.trim()
    : null;

  // A figure the backend did not send stays unknown (null) — it is
  // never shown as 0 and never coloured as a variance.
  const hasBilled = rec.billFuelConsumed != null && Number.isFinite(Number(rec.billFuelConsumed));
  const hasTelematics =
    rec.status !== 'NO_DATA' &&
    rec.fleetEdgeFuelConsumed != null &&
    Number.isFinite(Number(rec.fleetEdgeFuelConsumed));
  const billedL = hasBilled ? Number(rec.billFuelConsumed) : null;
  const telematicsL = hasTelematics ? Number(rec.fleetEdgeFuelConsumed) : null;
  const diffL = hasBilled && hasTelematics ? -(rec.variance ?? 0) : null;
  const diffPct =
    hasBilled && hasTelematics && rec.variancePercent != null ? -(rec.variancePercent ?? 0) : null;
  const varianceTone =
    diffL == null ? '' : diffL < -0.01 ? 'is-over' : Math.abs(diffL) <= 5 ? 'is-clean' : 'is-under';

  let durationStr = '';
  if (rec.fromDate && rec.toDate) {
    const ms = new Date(rec.toDate) - new Date(rec.fromDate);
    if (ms > 0) durationStr = fmtDuration(ms / (1000 * 60));
  }

  const isReview = rec.status === 'PENDING_REVIEW' || rec.needsAction;
  return { reg, driver, billedL, telematicsL, diffL, diffPct, varianceTone, durationStr, isReview };
}

const ComparisonTable = ({
  activeTab,
  records = [],
  total = null,
  totalPages = 1,
  page = 1,
  limit = 20,
  isLoading = false,
  activeFilters = 0,
  error = null,
  onRetry = null,
  auditTotal = null,
  onPageChange,
  onSelectRow,
  onReview,
  onResetFilters,
  embedded = false,
  toolbarTarget = null,
}) => {
  if (embedded) {
    const rows = records.map((record) => ({
      ...record,
      readings: comparisonValues(record),
      original: record,
    }));
    const columns = [
      {
        key: 'vehicle',
        label: 'Truck',
        render: (row) => (
          <span className="mhub-cell">
            <span className="mhub-plate">{row.readings.reg}</span>
            <span className="mhub-sub">{row.readings.driver || 'Driver not assigned'}</span>
          </span>
        ),
      },
      {
        key: 'window',
        label: 'Interval',
        render: (row) => (
          <span className="mhub-cell">
            <span>{formatDateRange(row.fromDate, row.toDate)}</span>
            {row.readings.durationStr && (
              <span className="mhub-sub">{row.readings.durationStr}</span>
            )}
          </span>
        ),
      },
      {
        key: 'billed',
        label: 'On bills',
        align: 'right',
        render: (row) => (row.readings.billedL == null ? '—' : fmtLitres(row.readings.billedL)),
      },
      {
        key: 'engine',
        label: 'Engine diesel',
        align: 'right',
        render: (row) =>
          row.readings.telematicsL == null ? '—' : fmtLitres(row.readings.telematicsL),
      },
      {
        key: 'variance',
        label: 'Difference',
        align: 'right',
        render: (row) => (
          <span className="mhub-cell">
            <span>
              {row.readings.diffL == null
                ? '—'
                : `${row.readings.diffL > 0 ? '+' : ''}${row.readings.diffL.toFixed(1)} L`}
            </span>
            {row.readings.diffPct != null && (
              <span className="mhub-sub">
                {row.readings.diffPct > 0 ? '+' : ''}
                {row.readings.diffPct.toFixed(1)}%
              </span>
            )}
          </span>
        ),
      },
      {
        key: 'result',
        label: 'Result',
        render: (row) => (
          <span className="mhub-cell">
            {row.isFlagged ? (
              <span className="tmil-pill tmil-pill--bad" title={row.flagReason}>
                Flagged
              </span>
            ) : row.readings.isReview ? (
              <span className="tmil-pill tmil-pill--warn" title={row.reviewReason}>
                Needs review
              </span>
            ) : row.status === 'NO_DATA' ? (
              <span className="tmil-pill">No engine reading</span>
            ) : (
              <span className="tmil-pill tmil-pill--ok">Clean</span>
            )}
            {row.isOdometerFlagged ? (
              <span className="mhub-sub" title={row.odometerFlagReason}>
                Odometer mismatch
              </span>
            ) : row.readings.isReview ? (
              <span className="mhub-sub">Check odometer</span>
            ) : row.ocrOdometerReading != null ? (
              <span className="mhub-sub">Odometer verified</span>
            ) : null}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Action',
        render: (row) => (
          <button
            type="button"
            className="pshell-btn"
            onKeyDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              if (row.readings.isReview) onReview?.(row.original);
              else onSelectRow?.(row.original);
            }}
            aria-label={`${row.readings.isReview ? 'Review' : 'Audit'} ${row.readings.reg}`}
          >
            {row.readings.isReview ? (
              <>
                <PencilLine size={13} aria-hidden="true" /> Review
              </>
            ) : (
              <>
                <Eye size={13} aria-hidden="true" /> Audit
              </>
            )}
          </button>
        ),
      },
    ];
    return (
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row._id}
        toolbarTarget={toolbarTarget}
        loading={isLoading}
        error={error}
        onRetry={onRetry}
        onRowClick={(row) => onSelectRow?.(row.original)}
        showing={rows.length}
        total={total}
        emptyTitle="No comparison intervals match these filters"
        emptyHint="Pick a wider date range or clear the search and status filters."
        pagination={
          <EnterprisePagination
            page={page}
            pageSize={limit}
            totalPages={Math.max(1, totalPages)}
            totalItems={total ?? undefined}
            onPageChange={onPageChange}
          />
        }
      />
    );
  }
  return (
    <div className="fc-card">
      <div className="fc-table-wrap">
        <table className="fc-table">
          <thead>
            <tr>
              <th style={{ width: '22%' }}>Vehicle & Driver</th>
              <th style={{ width: '20%' }}>Interval Window</th>
              <th className="fc-center" style={{ width: '12%' }}>
                Billed
              </th>
              <th className="fc-center" style={{ width: '12%' }}>
                CAN-bus
              </th>
              <th className="fc-center" style={{ width: '15%' }}>
                Variance (Δ)
              </th>
              <th className="fc-center" style={{ width: '10%' }}>
                Status
              </th>
              <th className="fc-center" style={{ width: '9%' }}>
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- a table cell, not a control; the rule reads <td> as a gridcell and stops before the text inside */}
                <td colSpan={7}>
                  <div className="fc-state">
                    <div className="fc-spinner" />
                    <div className="fc-state__title" style={{ marginTop: 14 }}>
                      Calculating & Auditing Fuel Intervals…
                    </div>
                    <div className="fc-state__sub">
                      Reconciling billed fuel slips against CAN-bus telematics consumption.
                    </div>
                  </div>
                </td>
              </tr>
            )}

            {!isLoading && error != null && (
              // eslint-disable-next-line jsx-a11y/control-has-associated-label -- a table row, not a control; the rule reads <tr> as an interactive row and stops before the text inside
              <tr>
                <td colSpan={7}>
                  <div className="fc-state">
                    <ErrorCard error={error} onRetry={onRetry} />
                  </div>
                </td>
              </tr>
            )}

            {!isLoading && error == null && records.length === 0 && (
              // eslint-disable-next-line jsx-a11y/control-has-associated-label -- a table row, not a control; the rule reads <tr> as an interactive row and stops before the text inside
              <tr>
                <td colSpan={7}>
                  <div className="fc-state">
                    <div className="fc-state__icon">
                      <Inbox size={26} />
                    </div>
                    <div className="fc-state__title">No comparison intervals found</div>
                    <div className="fc-state__sub">
                      {activeFilters > 0
                        ? 'No intervals match your active search or filter criteria.'
                        : activeTab === 'flagged'
                          ? 'Zero fuel discrepancies detected! All audited intervals match telematics within tolerance.'
                          : activeTab === 'review'
                            ? 'All caught up! No tasks currently pending manager reconciliation.'
                            : 'No fuel comparison records exist for this fleet.'}
                      {auditTotal != null && auditTotal > 0 && activeFilters > 0
                        ? ` The whole fuel audit holds ${auditTotal} interval${
                            auditTotal === 1 ? '' : 's'
                          }.`
                        : ''}
                    </div>
                    {activeFilters > 0 && onResetFilters && (
                      <button
                        type="button"
                        className="fc-btn"
                        style={{ marginTop: 14 }}
                        onClick={onResetFilters}
                      >
                        Reset All Filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}

            {!isLoading &&
              records.map((rec) => {
                const {
                  reg,
                  driver,
                  billedL,
                  telematicsL,
                  diffL,
                  diffPct,
                  varianceTone,
                  durationStr,
                  isReview,
                } = comparisonValues(rec);

                return (
                  <tr
                    key={rec._id}
                    className="fc-table__row"
                    tabIndex={onSelectRow ? 0 : undefined}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelectRow?.(rec);
                      }
                    }}
                    onClick={() => onSelectRow?.(rec)}
                  >
                    {/* Vehicle & Driver */}
                    {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- a table cell, not a control; the rule reads <td> as a gridcell and stops before the text inside */}
                    <td>
                      <div className="fc-veh-cell">
                        <span className="fc-plate-badge fc-mono">{reg}</span>
                        <div className="fc-driver-subline" title={driver || 'Unassigned driver'}>
                          <User size={12} className="shrink-0 text-slate-400" />
                          <span className="truncate">
                            {driver || (
                              <span className="text-slate-400 font-normal">Unassigned</span>
                            )}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Interval Window */}
                    <td>
                      <div className="fc-date-cell">
                        <span className="fc-date-range">
                          {formatDateRange(rec.fromDate, rec.toDate)}
                        </span>
                        {durationStr && (
                          <span className="fc-duration-chip">
                            <Clock size={11} /> {durationStr}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Billed Fuel */}
                    <td className="fc-center">
                      <span className="fc-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                        {fmtLitres(billedL)}
                      </span>
                    </td>

                    {/* Telematics Fuel */}
                    <td className="fc-center">
                      <span className="fc-mono font-semibold text-sm text-slate-700 dark:text-slate-300">
                        {telematicsL != null ? fmtLitres(telematicsL) : '—'}
                      </span>
                    </td>

                    {/* Variance */}
                    {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- a table cell, not a control; the rule reads <td> as a gridcell and stops before the text inside */}
                    <td className="fc-center">
                      <div className={`fc-variance-chip ${varianceTone}`}>
                        <span className="fc-variance-val fc-mono">
                          {diffL != null ? `${diffL > 0 ? '+' : ''}${diffL.toFixed(1)} L` : '—'}
                        </span>
                        <span className="fc-variance-pct fc-mono">
                          {diffPct != null
                            ? `(${diffPct > 0 ? '+' : ''}${diffPct.toFixed(1)}%)`
                            : ''}
                        </span>
                      </div>
                    </td>

                    {/* Status & Odometer Check */}
                    <td className="fc-center">
                      <div className="fc-status-stack">
                        {rec.isFlagged ? (
                          <span
                            className="fc-badge fc-badge--danger"
                            title={rec.flagReason || 'Billed fuel exceeds CAN-bus telematics'}
                          >
                            <AlertTriangle size={12} /> Flagged
                          </span>
                        ) : isReview ? (
                          <span
                            className="fc-badge fc-badge--warning"
                            title={
                              rec.reviewReason || 'Odometer or date discrepancy requires review'
                            }
                          >
                            <Clock size={12} /> Review
                          </span>
                        ) : rec.status === 'NO_DATA' ? (
                          <span className="fc-badge fc-badge--neutral">No Data</span>
                        ) : (
                          <span className="fc-badge fc-badge--success">
                            <CheckCircle2 size={12} /> Clean
                          </span>
                        )}

                        {rec.isOdometerFlagged ? (
                          <span
                            className="fc-sub-badge fc-sub-badge--danger"
                            title={rec.odometerFlagReason || 'Odometer mismatch'}
                          >
                            <Gauge size={11} /> Odo Diff
                          </span>
                        ) : isReview ? (
                          <span
                            className="fc-sub-badge fc-sub-badge--warning"
                            title="Odometer reading needs confirmation"
                          >
                            <Gauge size={11} /> Odo Check
                          </span>
                        ) : rec.ocrOdometerReading != null ? (
                          <span
                            className="fc-sub-badge fc-sub-badge--success"
                            title="Odometer verified"
                          >
                            <CheckCircle2 size={11} /> Odo OK
                          </span>
                        ) : null}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="fc-center" onClick={(e) => e.stopPropagation()}>
                      <div className="fc-row-actions">
                        {isReview ? (
                          <button
                            type="button"
                            className="fc-action-btn fc-action-btn--review"
                            onClick={() => onReview?.(rec)}
                            title="Review and correct odometer reading"
                            aria-label={`Review ${reg}`}
                          >
                            <PencilLine size={13} /> Review
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="fc-action-btn"
                            onClick={() => onSelectRow?.(rec)}
                            title="Audit telematics interval details"
                            aria-label={`Audit ${reg}`}
                          >
                            <Eye size={13} /> Audit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {!isLoading && records.length > 0 && (
        <div className="fc-pagination">
          <div className="fc-pagination__info">
            Showing <span className="fc-mono font-bold">{(page - 1) * limit + 1}</span>–
            <span className="fc-mono font-bold">
              {Math.min(page * limit, total ?? records.length)}
            </span>{' '}
            {total != null ? (
              <>
                of <span className="fc-mono font-bold">{total}</span> intervals
              </>
            ) : (
              'intervals on this page'
            )}
          </div>

          <div className="fc-pagination__controls">
            <button
              type="button"
              className="fc-pagination__btn"
              onClick={() => onPageChange?.(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>

            <span className="fc-pagination__page-indicator fc-mono">
              {page} / {Math.max(1, totalPages)}
            </span>

            <button
              type="button"
              className="fc-pagination__btn"
              onClick={() => onPageChange?.(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ComparisonTable;
