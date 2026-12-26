import { NOT_KNOWN, UNNAMED_PLAZA } from './tollCrossingFacts';

export const PAGE_SIZE = 25;
export const TABS = ['crossings', 'tolls', 'report', 'ranking', 'plazas'];

export const vehicleKey = (row) => (row.vehicleId ? String(row.vehicleId) : 'unassigned');
export const statusOf = (row) =>
  row.reconciled ? 'Reconciled' : Number.isFinite(row.amountInr) ? 'Estimate' : 'Unpriced';

export function crossingRows(rows, report) {
  const drivers = new Map(
    (report?.drivers || [])
      .filter((row) => row.driverId)
      .map((row) => [String(row.driverId), row.driverName]),
  );
  return (rows || []).map((row) => ({
    ...row,
    id: String(row._id),
    truck: row.registrationNumber || 'Unassigned vehicle',
    plaza:
      row.plazaNamed === false ? UNNAMED_PLAZA : row.plazaName || row.plazaKey || UNNAMED_PLAZA,
    // Only a direction the fare rules decided counts; anything else is not known.
    direction: ['ONWARD', 'RETURN'].includes(row.direction) ? row.direction : 'UNKNOWN',
    driver:
      drivers.get(String(row.driverId)) || (row.driverId ? 'Assigned driver' : 'Unattributed'),
    directionText:
      row.direction === 'RETURN' ? 'Return' : row.direction === 'ONWARD' ? 'Onward' : NOT_KNOWN,
    status: statusOf(row),
  }));
}

export function ledgerRows(rows, type) {
  return (rows || []).map((row) => ({
    ...row,
    id: String((type === 'report' ? row.vehicleId : row.driverId) || 'unassigned'),
    name:
      type === 'report'
        ? row.registrationNumber || 'Unassigned vehicle'
        : row.driverName || (row.driverId ? 'Assigned driver' : 'Unattributed'),
    acceptedBills: Number.isFinite(row.bySource?.DRIVER_BILL) ? row.bySource.DRIVER_BILL : 0,
    manualCharges: Number.isFinite(row.bySource?.MANUAL) ? row.bySource.MANUAL : 0,
  }));
}

export function ledgerSummary(rows) {
  return (rows || []).reduce(
    (out, row) => ({
      charges: out.charges + row.charges,
      knownInr: Math.round((out.knownInr + row.knownInr) * 100) / 100,
      unknownPasses: out.unknownPasses + row.unknownPasses,
    }),
    { charges: 0, knownInr: 0, unknownPasses: 0 },
  );
}

/** Missing amounts always stay last, in either direction. Sort the complete dataset before paging. */
export function sortRows(rows, { key, order }) {
  if (!key || !order) return rows;
  return [...rows].sort((a, b) => {
    const left = a[key];
    const right = b[key];
    if (left == null) return right == null ? 0 : 1;
    if (right == null) return -1;
    const diff =
      typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'en-IN', { numeric: true });
    return diff * (order === 'asc' ? 1 : -1);
  });
}

export function filterRows(rows, { search = '', status = 'all', direction = 'all' }) {
  const needle = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (status !== 'all' && row.status !== status) return false;
    if (direction !== 'all' && row.direction !== direction) return false;
    return (
      !needle ||
      `${row.truck || ''} ${row.plaza || ''} ${row.name || ''} ${row.state || ''} ${row.nhNo || ''} ${row.sourceKey || ''}`
        .toLowerCase()
        .includes(needle)
    );
  });
}

/** Crossings are evidence; vehicle/driver chart money comes from the reconciled ledger. */
export function chartsFor(tab, rows) {
  if (tab === 'crossings') {
    const groups = new Map();
    for (const row of rows) {
      const key = row.plazaKey || row.plaza;
      const group = groups.get(key) || { label: row.plaza, value: 0, unpriced: 0 };
      group.value += 1;
      if (row.status === 'Unpriced') group.unpriced += 1;
      groups.set(key, group);
    }
    return [
      {
        title: 'Crossings by plaza',
        unit: 'passes',
        points: [...groups.values()]
          .sort((a, b) => b.value - a.value)
          .map((row) => ({ ...row, details: [['Unpriced crossing estimates', row.unpriced]] })),
      },
    ];
  }
  if (tab === 'plazas')
    return [
      {
        title: 'Published 4–6 axle single fare',
        unit: '₹',
        points: rows.map((row) => ({
          label: row.name,
          value: row.rates?.axle_4_6_single > 0 ? row.rates.axle_4_6_single : null,
        })),
      },
    ];
  return [
    {
      title: tab === 'tolls' ? 'Known toll amount by plaza' : 'Known toll amount',
      unit: '₹',
      points: rows.map((row) => ({
        label: row.named === false ? UNNAMED_PLAZA : row.name,
        // Nothing in the group has an amount: no bar, not a bar of ₹0.
        value: row.charges > 0 && row.unknownPasses >= row.charges ? null : row.knownInr,
        details: [
          ['Unpriced charges', row.unknownPasses],
          ['Charges', row.charges],
        ],
      })),
    },
  ];
}
