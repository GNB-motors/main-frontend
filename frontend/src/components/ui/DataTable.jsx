import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, ArrowDown, Columns3 } from 'lucide-react';
import EmptyState from '../cluster/EmptyState';
import ToolbarPortal from './ToolbarPortal';
import {
  nextSort,
  readDensity,
  visibleColumns,
  footerSummary,
  readHiddenColumns,
  writeHiddenColumns,
} from '../../lib/tableState';
import { getPref, setPref } from '../../utils/session.js';

/**
 * DataTable — the one table every fleet list uses (master plan C.2).
 * Sortable headers (asc → desc → none, server-side via onSort when the list
 * is paginated — never a client-side sort of one page presented as the top
 * of the whole), sticky header, column visibility menu, and a footer whose
 * count always names the total.
 *
 * columns: [{ key, label, sortKey?, sortable?, align?, width?, render?(row) }]
 * `toolbarExtra` slots a search box / export / filter trigger into the
 * table's own toolbar (next to the column-visibility menu) for pages that
 * want those controls inside the table instead of a separate filter row.
 *
 *   <DataTable
 *     columns={COLUMNS} rows={rows} rowKey={(r) => r._id}
 *     loading={loading} error={error} onRetry={refresh}
 *     sortBy={params.sortBy} sortOrder={params.order}
 *     onSort={(key, order) => setParams({ sortBy: key, order })}
 *     showing={rows.length} total={pagination?.totalCount ?? rows.length}
 *     activeFilters={2}
 *     onRowClick={(row) => navigate(`/trips/${row._id}`)}
 *     onRowMouseEnter={(row) => setHoveredId(row._id)}
 *     onRowMouseLeave={() => setHoveredId(null)}
 *     rowClassName={(row) => row._id === selectedId ? 'dt-row--selected' : ''}
 *     expandedKeys={openIds} renderExpanded={(row) => <RowDetail row={row} />}
 *     emptyTitle="No trips in this window" emptyHint="Widen the date range." emptyAction={...}
 *   />
 */
export default function DataTable({
  columns = [],
  rows = [],
  rowKey = (r, i) => r?._id ?? i,
  rowClassName = null,
  loading = false,
  error = null,
  onRetry = null,
  sortBy = null,
  sortOrder = null,
  onSort = null,
  paginated = false,
  showing = null,
  total = null,
  activeFilters = 0,
  emptyTitle = 'Nothing here yet',
  emptyHint = null,
  emptyAction = null,
  onRowClick = null,
  onRowMouseEnter = null,
  onRowMouseLeave = null,
  className = '',
  // Row selection — additive and default-off, so existing callers are untouched.
  selectable = false,
  selectedKeys = null,
  onSelectionChange = null,
  isRowSelectable = null,
  pagination = null,
  // Extra controls (search box, export, filter trigger, …) rendered inside the
  // table's own toolbar, to the left of the column-visibility menu. Additive
  // and default-off so existing callers that render their own filter row above
  // the table are untouched.
  toolbarExtra = null,
  toolbarTarget = null,
  // A title block on the toolbar's left, so a card's heading, its search and
  // the column menu share one row. Additive and default-off.
  toolbarLead = null,
  // Drop-down detail under a row: rows whose key is in `expandedKeys` get a
  // full-width row from `renderExpanded(row)`. Default-off.
  expandedKeys = null,
  renderExpanded = null,
  // Composed <tbody> sections for cursor streams. They own loading, empty
  // and load-more rows; columns stay fixed and no total is invented.
  body = null,
  // Optional columns hidden by default, and a key to remember the viewer's own
  // show/hide choice in this browser.
  defaultHidden = [],
  columnPrefsKey = null,
}) {
  // Column visibility. `defaultHidden` are the keys a page hides by default
  // (optional columns); `columnPrefsKey` persists the viewer's own choice in
  // this browser, so turning a column on keeps it on.
  const [hidden, setHidden] = useState(() =>
    columnPrefsKey
      ? readHiddenColumns({ getItem: getPref }, columnPrefsKey, defaultHidden)
      : new Set(defaultHidden),
  );
  const density = readDensity({ getItem: getPref });
  const [menuOpen, setMenuOpen] = useState(false);
  const colsRef = useRef(null);

  // The column menu closes on a press outside it or on Escape, like every other popover.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (e) => {
      if (colsRef.current && !colsRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const cols = useMemo(
    () => (body != null ? columns : visibleColumns(columns, hidden)),
    [columns, hidden, body],
  );

  const toggleColumn = (key) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      if (columnPrefsKey) writeHiddenColumns({ setItem: setPref }, columnPrefsKey, next);
      return next;
    });
  };

  const handleSort = (col) => {
    if (!onSort || !col.sortable) return;
    const order = nextSort(sortBy === col.sortKey ? sortOrder : null);
    onSort(col.sortKey || col.key, order);
  };

  const isEmpty = body == null && !loading && !error && rows.length === 0;
  const summary = footerSummary({
    showing: showing ?? rows.length,
    total: total ?? rows.length,
    activeFilters,
  });
  // The row count is printed once: the pagination row owns it when the table
  // has one, otherwise the table's own toolbar (or footer) carries it.
  const hasPagination = Boolean(pagination);
  const showFoot = body == null && (paginated || hasPagination) && rows.length > 0;

  // Visible + selectable rows, in display order — "select all" only ever
  // touches what search/filtering has left on screen, never hidden rows.
  const visibleSelectableKeys = useMemo(() => {
    if (!selectable) return [];
    return rows
      .map((row, i) => ({ row, key: rowKey(row, i) }))
      .filter(({ row }) => !isRowSelectable || isRowSelectable(row))
      .map(({ key }) => key);
  }, [selectable, rows, rowKey, isRowSelectable]);

  const selectedSet = selectedKeys || new Set();
  const selectedVisibleCount = visibleSelectableKeys.filter((k) => selectedSet.has(k)).length;
  const allVisibleSelected =
    visibleSelectableKeys.length > 0 && selectedVisibleCount === visibleSelectableKeys.length;
  const someVisibleSelected = selectedVisibleCount > 0 && !allVisibleSelected;

  const toggleSelectAll = () => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (allVisibleSelected) {
      visibleSelectableKeys.forEach((k) => next.delete(k));
    } else {
      visibleSelectableKeys.forEach((k) => next.add(k));
    }
    onSelectionChange(next);
  };

  const toggleRow = (key) => {
    if (!onSelectionChange) return;
    const next = new Set(selectedSet);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectionChange(next);
  };

  const toolsRight = (
    <div className="dt-tools-right">
      {toolbarExtra}
      <div className="dt-cols" ref={colsRef}>
        <button
          type="button"
          className="dt-tool"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-label="Column visibility"
        >
          <Columns3 size={13} />
          {toolbarTarget ? <span>Columns</span> : null}
        </button>
        {menuOpen ? (
          <div className="dt-cols-menu" role="menu">
            {columns
              .filter((c) => c.key !== 'actions')
              .map((c) => (
                <label key={c.key} className="dt-cols-item">
                  {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- named by the wrapping <label>'s {c.label} text, which the rule cannot see */}
                  <input
                    type="checkbox"
                    checked={!hidden.has(c.key)}
                    onChange={() => toggleColumn(c.key)}
                  />
                  {c.label}
                </label>
              ))}
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className={`dt dt--${density} ${className}`.trim()}>
      {body == null && toolbarTarget ? (
        <ToolbarPortal target={toolbarTarget}>{toolsRight}</ToolbarPortal>
      ) : null}
      {body == null && (!toolbarTarget || toolbarLead || !showFoot) ? (
        <div className="dt-tools">
          {toolbarLead ? <div className="dt-tools-lead">{toolbarLead}</div> : null}
          {showFoot ? null : (
            <span className="dt-summary" aria-live="polite">
              {summary}
            </span>
          )}
          {!toolbarTarget && toolsRight}
        </div>
      ) : null}

      <div className="dt-scroll">
        <table className="dt-table">
          <thead>
            <tr>
              {selectable ? (
                <th className="dt-th-select" style={{ width: 36 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allVisibleSelected}
                    disabled={visibleSelectableKeys.length === 0}
                    ref={(el) => {
                      if (el) el.indeterminate = someVisibleSelected;
                    }}
                    onChange={toggleSelectAll}
                  />
                </th>
              ) : null}
              {cols.map((col) => {
                const active = sortBy === (col.sortKey || col.key);
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={{ width: col.width, textAlign: col.align }}
                    aria-sort={
                      active && sortOrder
                        ? sortOrder === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    {col.sortable && onSort ? (
                      <button
                        type="button"
                        className={`dt-th-sort${active ? ' dt-th-sort--active' : ''}`}
                        onClick={() => handleSort(col)}
                      >
                        {col.label}
                        {active && sortOrder === 'asc' ? <ArrowUp size={11} /> : null}
                        {active && sortOrder === 'desc' ? <ArrowDown size={11} /> : null}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          {body != null ? (
            body
          ) : (
            <tbody>
              {!error && loading && rows.length === 0
                ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={`skel-${i}`} className="dt-row dt-row--skeleton" aria-hidden>
                      {selectable ? (
                        <td aria-hidden="true">
                          <span className="dt-skel" />
                        </td>
                      ) : null}
                      {cols.map((col) => (
                        <td key={col.key} style={{ textAlign: col.align }} aria-hidden="true">
                          <span className="dt-skel" />
                        </td>
                      ))}
                    </tr>
                  ))
                : rows.map((row, i) => {
                    const extra = rowClassName ? rowClassName(row, i) : '';
                    const key = rowKey(row, i);
                    const rowSelectable = selectable && (!isRowSelectable || isRowSelectable(row));
                    const expanded = Boolean(renderExpanded && expandedKeys?.has(key));
                    return (
                      <React.Fragment key={key}>
                        <tr
                          className={`dt-row${extra ? ` ${extra}` : ''}${expanded ? ' dt-row--expanded' : ''}`}
                          onClick={onRowClick ? () => onRowClick(row, i) : undefined}
                          onMouseEnter={onRowMouseEnter ? () => onRowMouseEnter(row, i) : undefined}
                          onMouseLeave={onRowMouseLeave ? () => onRowMouseLeave(row, i) : undefined}
                          style={onRowClick ? { cursor: 'pointer' } : undefined}
                        >
                          {selectable ? (
                            <td className="dt-td-select" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                aria-label={`Select row ${i + 1}`}
                                checked={selectedSet.has(key)}
                                disabled={!rowSelectable}
                                onChange={() => toggleRow(key)}
                              />
                            </td>
                          ) : null}
                          {cols.map((col) => (
                            <td
                              key={col.key}
                              style={{ textAlign: col.align }}
                              data-label={col.label}
                            >
                              {col.render ? col.render(row, i) : (row?.[col.key] ?? '—')}
                            </td>
                          ))}
                        </tr>
                        {expanded ? (
                          <tr className="dt-row-detail">
                            <td colSpan={cols.length + (selectable ? 1 : 0)}>
                              {renderExpanded(row, i)}
                            </td>
                          </tr>
                        ) : null}
                      </React.Fragment>
                    );
                  })}
            </tbody>
          )}
        </table>

        {isEmpty ? (
          <div className="dt-empty">
            <EmptyState title={emptyTitle} hint={emptyHint} action={emptyAction} />
          </div>
        ) : null}

        {error ? (
          <div className="dt-error" role="alert">
            <p>Could not load this list.</p>
            {onRetry ? (
              <button type="button" className="pshell-btn" onClick={onRetry}>
                Try again
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {showFoot ? (
        <div className="dt-foot">
          {hasPagination ? null : <span className="dt-summary">{summary}</span>}
          {hasPagination ? <div className="dt-pagination">{pagination}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
