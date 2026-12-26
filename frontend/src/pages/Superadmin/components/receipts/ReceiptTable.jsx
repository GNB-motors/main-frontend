import { ArrowDown, ArrowUp, AlertTriangle } from 'lucide-react';
import EnterprisePagination from '../../../../components/ui/EnterprisePagination';
import ReceiptRowSkeleton from './ReceiptRowSkeleton';
import ReceiptRow from './ReceiptRow';
import InboxEmpty from './InboxEmpty';
import './receiptReview.css';

const SKEL_ROWS = 6;
const COLUMNS = 11;

const ReceiptTable = ({
  selectedIds,
  isAllSelected,
  isSomeSelected,
  toggleSelectAll,
  selectableItems,
  toggleSort,
  sortDirection,
  loading,
  filtered,
  activeFiltersCount,
  status,
  counts,
  onShowView,
  resetAllFilters,
  setActiveDrawerId,
  toggleSelectOne,
  setPreviewImage,
  handleSingleApprove,
  listMeta,
  page,
  pageSize,
  setPage,
  setPageSize,
  error = '',
  onRetry,
  rowErrors = {},
  onRetryRow,
}) => (
  <div className="ra-card">
    <div
      className="ra-table-wrap"
      style={{
        paddingBottom: selectedIds.size > 0 ? 80 : 0,
        transition: 'padding-bottom 0.2s',
      }}
    >
      <table className="ra-table rv-table">
        <thead>
          <tr>
            <th className="ra-table__th-select">
              <input
                type="checkbox"
                className="ra-checkbox"
                checked={isAllSelected}
                ref={(el) => {
                  if (el) el.indeterminate = isSomeSelected;
                }}
                onChange={toggleSelectAll}
                disabled={selectableItems.length === 0}
                aria-label="Select all ready receipts"
              />
            </th>
            <th>Truck</th>
            <th
              className="ra-sortable"
              aria-sort={sortDirection === 'desc' ? 'descending' : 'ascending'}
            >
              <button
                type="button"
                className="rv-sort"
                onClick={toggleSort}
                title={sortDirection === 'desc' ? 'Newest first' : 'Oldest first'}
              >
                Fill time
                {sortDirection === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />}
              </button>
            </th>
            <th className="ra-right">Litres</th>
            <th className="ra-right">Amount</th>
            <th className="ra-right">Odometer</th>
            <th>Station</th>
            <th>Driver</th>
            <th>To check</th>
            <th>Status</th>
            <th className="ra-center">Actions</th>
          </tr>
        </thead>
        <tbody aria-busy={loading}>
          {loading && Array.from({ length: SKEL_ROWS }, (_, i) => <ReceiptRowSkeleton key={i} />)}

          {/* A failed load is a failure, never an empty inbox. */}
          {!loading && error && (
            <tr>
              <td colSpan={COLUMNS} aria-label="The receipts did not load">
                <div
                  className="ra-state ra-state--error"
                  role="alert"
                  style={{ padding: '50px 0' }}
                >
                  <div className="ra-state__icon">
                    <AlertTriangle size={26} />
                  </div>
                  <div className="ra-state__title">The receipts did not load</div>
                  <div style={{ color: 'var(--muted-foreground)', fontSize: '13px', marginTop: 4 }}>
                    {error}
                  </div>
                  <button
                    type="button"
                    className="ra-btn ra-btn--ghost"
                    style={{ marginTop: 14 }}
                    onClick={onRetry}
                  >
                    Try again
                  </button>
                </div>
              </td>
            </tr>
          )}

          {!loading && !error && filtered.length === 0 && (
            <tr>
              <td colSpan={COLUMNS}>
                <InboxEmpty
                  view={status}
                  counts={counts}
                  filtersOn={activeFiltersCount > 0}
                  onResetFilters={resetAllFilters}
                  onShowView={onShowView}
                />
              </td>
            </tr>
          )}

          {!loading &&
            !error &&
            filtered.map((d) => (
              <ReceiptRow
                key={d._id}
                d={d}
                selectedIds={selectedIds}
                setActiveDrawerId={setActiveDrawerId}
                toggleSelectOne={toggleSelectOne}
                setPreviewImage={setPreviewImage}
                handleSingleApprove={handleSingleApprove}
                rowError={rowErrors[d._id] || ''}
                onRetryRow={onRetryRow}
              />
            ))}
        </tbody>
      </table>
    </div>
    {listMeta && (
      <EnterprisePagination
        page={page}
        totalPages={listMeta.totalPages}
        totalItems={listMeta.total}
        pageSize={pageSize}
        pageSizeOptions={[25, 50, 100, 200]}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    )}
  </div>
);

export default ReceiptTable;
