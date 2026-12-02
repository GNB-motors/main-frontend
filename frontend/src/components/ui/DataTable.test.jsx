import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import DataTable from './DataTable';
import EnterprisePagination from './EnterprisePagination';

const COLUMNS = [
  { key: 'plate', label: 'Vehicle' },
  { key: 'driver', label: 'Driver' },
];

const ROWS = [
  { _id: 'a1', plate: 'WB 23 F 4821', driver: 'Rakesh Yadav' },
  { _id: 'b2', plate: 'DL 1 GC 9902', driver: 'Not assigned' },
];

function renderTable(extraProps = {}) {
  return render(<DataTable columns={COLUMNS} rows={ROWS} rowKey={(r) => r._id} {...extraProps} />);
}

describe('DataTable row count', () => {
  // The count is printed once: the pagination row owns it when the table has
  // one, so the toolbar and the footer never repeat it.
  it('prints the count once, in the pagination row, when the table is paginated', () => {
    const { container } = renderTable({
      showing: 2,
      total: 1352,
      pagination: (
        <EnterprisePagination page={1} totalPages={136} totalItems={1352} pageSize={10} />
      ),
    });
    expect(container.querySelectorAll('.dt-summary')).toHaveLength(0);
    expect(container.textContent.match(/1\u201310 of 1,352/g)).toHaveLength(1);
  });

  it('keeps a single count line for an unpaginated table', () => {
    const { container } = renderTable({ showing: 2, total: 1352 });
    const summaries = container.querySelectorAll('.dt-summary');
    expect(summaries).toHaveLength(1);
    expect(summaries[0].textContent).toBe('Showing 2 of 1,352');
  });

  it('counts in the footer row when the table is paginated without a pager', () => {
    const { container } = renderTable({ showing: 2, total: 1352, paginated: true });
    const summaries = container.querySelectorAll('.dt-summary');
    expect(summaries).toHaveLength(1);
    expect(summaries[0].textContent).toBe('Showing 2 of 1,352');
  });
});

describe('DataTable toolbar', () => {
  // Read through session.js's getPref, the one sanctioned storage gateway.
  it('keeps the row density saved in this browser', () => {
    localStorage.setItem('gnb.table.density', 'compact');
    try {
      const { container } = renderTable();
      expect(container.firstChild).toHaveClass('dt--compact');
    } finally {
      localStorage.removeItem('gnb.table.density');
    }
    const { container } = renderTable();
    expect(container.querySelector('.dt')).toHaveClass('dt--comfortable');
  });

  it('has no row-density toggle', () => {
    const { queryByLabelText } = renderTable();
    expect(queryByLabelText('Toggle row density')).toBeNull();
  });

  it('column visibility menu excludes the actions column', () => {
    const { getByLabelText, container } = renderTable({
      columns: [...COLUMNS, { key: 'actions', label: 'Actions' }],
    });
    fireEvent.click(getByLabelText('Column visibility'));
    const menu = container.querySelector('.dt-cols-menu');
    const labels = Array.from(menu.querySelectorAll('.dt-cols-item')).map((el) =>
      el.textContent.trim(),
    );
    expect(labels).toEqual(['Vehicle', 'Driver']);
  });
});

describe('DataTable rowClassName', () => {
  it('marks only the row whose predicate matches as selected', () => {
    const { container } = renderTable({
      rowClassName: (row) => (row._id === 'b2' ? 'dt-row--selected' : ''),
    });
    const bodyRows = container.querySelectorAll('tbody tr');
    expect(bodyRows).toHaveLength(2);
    expect(bodyRows[0].className).toBe('dt-row');
    expect(bodyRows[1].className).toBe('dt-row dt-row--selected');
  });

  it('renders plain rows when no rowClassName is given', () => {
    const { container } = renderTable();
    const bodyRows = container.querySelectorAll('tbody tr');
    expect(bodyRows[0].className).toBe('dt-row');
    expect(bodyRows[1].className).toBe('dt-row');
  });
});

describe('DataTable row selection (plan WS4)', () => {
  it('renders no selection column when selectable is not set', () => {
    const { container } = renderTable();
    expect(container.querySelector('.dt-th-select')).toBeNull();
    expect(container.querySelectorAll('tbody input[type="checkbox"]')).toHaveLength(0);
  });

  it('checking a row calls onSelectionChange with that row added to the set', () => {
    const onSelectionChange = vi.fn();
    const { container } = renderTable({
      selectable: true,
      selectedKeys: new Set(),
      onSelectionChange,
    });
    const rowCheckboxes = container.querySelectorAll('tbody input[type="checkbox"]');
    fireEvent.click(rowCheckboxes[1]);
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(['b2']));
  });

  it('unchecking a selected row removes it from the set, leaving others untouched', () => {
    const onSelectionChange = vi.fn();
    const { container } = renderTable({
      selectable: true,
      selectedKeys: new Set(['a1', 'b2']),
      onSelectionChange,
    });
    const rowCheckboxes = container.querySelectorAll('tbody input[type="checkbox"]');
    fireEvent.click(rowCheckboxes[0]);
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(['b2']));
  });

  it('select-all only affects the currently visible (filtered) rows', () => {
    const onSelectionChange = vi.fn();
    // Simulate an active search filter down to a single row — selectedKeys
    // already carries a selection from a row that is no longer visible.
    const { container } = renderTable({
      rows: [ROWS[1]],
      selectable: true,
      selectedKeys: new Set(['a1']),
      onSelectionChange,
    });
    const headerCheckbox = container.querySelector('.dt-th-select input');
    fireEvent.click(headerCheckbox);
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(['a1', 'b2']));
  });

  it('header checkbox is indeterminate when some but not all visible rows are selected', () => {
    const { container } = renderTable({
      selectable: true,
      selectedKeys: new Set(['a1']),
      onSelectionChange: () => {},
    });
    const headerCheckbox = container.querySelector('.dt-th-select input');
    expect(headerCheckbox.indeterminate).toBe(true);
    expect(headerCheckbox.checked).toBe(false);
  });

  it('header checkbox is checked (not indeterminate) once every visible row is selected', () => {
    const { container } = renderTable({
      selectable: true,
      selectedKeys: new Set(['a1', 'b2']),
      onSelectionChange: () => {},
    });
    const headerCheckbox = container.querySelector('.dt-th-select input');
    expect(headerCheckbox.indeterminate).toBe(false);
    expect(headerCheckbox.checked).toBe(true);
  });

  it('clicking select-all again clears only the visible selectable rows', () => {
    const onSelectionChange = vi.fn();
    const { container } = renderTable({
      selectable: true,
      selectedKeys: new Set(['a1', 'b2']),
      onSelectionChange,
    });
    fireEvent.click(container.querySelector('.dt-th-select input'));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set());
  });

  it('a row excluded by isRowSelectable renders a disabled checkbox and is skipped by select-all', () => {
    const onSelectionChange = vi.fn();
    const { container } = renderTable({
      selectable: true,
      selectedKeys: new Set(),
      onSelectionChange,
      isRowSelectable: (row) => row._id !== 'b2',
    });
    const rowCheckboxes = container.querySelectorAll('tbody input[type="checkbox"]');
    expect(rowCheckboxes[1].disabled).toBe(true);

    fireEvent.click(container.querySelector('.dt-th-select input'));
    expect(onSelectionChange).toHaveBeenCalledWith(new Set(['a1']));
  });

  it('selection state survives a re-sort (rows reordered, same keys)', () => {
    const onSelectionChange = vi.fn();
    const reordered = [ROWS[1], ROWS[0]];
    const { container } = renderTable({
      rows: reordered,
      selectable: true,
      selectedKeys: new Set(['a1']),
      onSelectionChange,
    });
    const rowCheckboxes = container.querySelectorAll('tbody input[type="checkbox"]');
    // a1 (Rakesh) is now the second row after the reorder — still checked.
    expect(rowCheckboxes[0].checked).toBe(false);
    expect(rowCheckboxes[1].checked).toBe(true);
  });
});

describe('DataTable cursor bodies', () => {
  it('keeps composed pages and their load-more action without inventing a total or hiding columns', () => {
    const more = vi.fn();
    const { getByRole, queryByText, queryByLabelText, rerender } = render(
      <DataTable
        columns={COLUMNS}
        body={
          <tbody>
            <tr>
              <td>WB 23 F 4821</td>
              <td>Rakesh</td>
            </tr>
            <tr>
              <td colSpan={2}>
                <button onClick={more}>Load more</button>
              </td>
            </tr>
          </tbody>
        }
      />,
    );
    fireEvent.click(getByRole('button', { name: 'Load more' }));
    expect(more).toHaveBeenCalledOnce();
    expect(queryByLabelText('Column visibility')).toBeNull();
    expect(queryByText(/Showing 0/)).toBeNull();
    expect(queryByText('Nothing here yet')).toBeNull();
    rerender(
      <DataTable
        columns={COLUMNS}
        body={
          <>
            <tbody>
              <tr>
                <td>WB 23 F 4821</td>
                <td>Rakesh</td>
              </tr>
            </tbody>
            <tbody>
              <tr>
                <td>DL 1 GC 9902</td>
                <td>Ravi</td>
              </tr>
            </tbody>
          </>
        }
      />,
    );
    expect(getByRole('cell', { name: 'WB 23 F 4821' })).toBeTruthy();
    expect(getByRole('cell', { name: 'DL 1 GC 9902' })).toBeTruthy();
    expect(getByRole('columnheader', { name: 'Vehicle' })).toHaveAttribute('scope', 'col');
  });
});
