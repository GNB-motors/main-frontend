import { useState } from 'react';
import useTelematicsMileage from './useTelematicsMileage';

const PAGE_SIZE = 15;

/** The By truck table: its order, its page, and the read behind it (the server pages it). */
export default function useTelematicsTable({ range, search, open, branchId, refreshKey }) {
  const [sort, setSort] = useState({ sortBy: 'odometerKm', order: 'desc' });
  const [page, setPage] = useState(1);
  // Another range, make, search or order is another list: back to page 1.
  const scope = JSON.stringify([range.from, range.to, range.manufacturer, search, sort]);
  const [shownScope, setShownScope] = useState(scope);
  if (shownScope !== scope) {
    setShownScope(scope);
    setPage(1);
  }
  const fleet = useTelematicsMileage(range, {
    enabled: open,
    branchId,
    refreshKey,
    query: {
      page,
      limit: PAGE_SIZE,
      sortBy: sort.sortBy,
      order: sort.order,
      search: search || undefined,
      chart: true,
    },
  });
  return { fleet, sort, onSort: setSort, page, onPageChange: setPage };
}
