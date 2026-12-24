import { formatDateTimeIST } from '../../../utils/dateUtils';
import { formatDuration } from '../../../utils/redesign/format';
import { numOrNull, sumOf } from './tripReportsUtils';

/** Minutes from leaving the loading place to reaching the unloading place; null when either is unknown. */
export function tripMinutes(row) {
  const left = Date.parse(row?.leftAt ?? row?.date ?? '');
  const reached = Date.parse(row?.reachedAt ?? '');
  if (!Number.isFinite(left) || !Number.isFinite(reached) || reached < left) return null;
  return Math.round((reached - left) / 60000);
}

const DASH = '—';
const text = (v) => (v == null || v === '' ? DASH : v);
const decimals = (d) => (v) => (v == null ? DASH : v.toFixed(d));
const when = (v) => (v ? formatDateTimeIST(v) : null);

/**
 * One list drives the table and the file, so they cannot drift apart. `value` is
 * what the file carries; `show` is how the table prints it. Times are written as
 * Indian-time text: a spreadsheet date would be read in the reader's own zone.
 */
const COLUMNS = [
  { key: 'vehicleNumber', label: 'Vehicle', value: (r) => r.vehicleNumber || null },
  { key: 'driverName', label: 'Driver', value: (r) => r.driverName || null },
  { key: 'from', label: 'Loaded at', value: (r) => r.from || null },
  { key: 'leftAt', label: 'Left loading', value: (r) => when(r.leftAt ?? r.date) },
  { key: 'to', label: 'Unloaded at', value: (r) => r.to || null },
  { key: 'reachedAt', label: 'Reached unloading', value: (r) => when(r.reachedAt) },
  {
    key: 'minutes',
    label: 'Time on road',
    value: (r) => {
      const min = tripMinutes(r);
      return min == null ? null : formatDuration(min);
    },
    end: true,
  },
  {
    key: 'distanceKm',
    label: 'Distance (km)',
    value: (r) => numOrNull(r.distanceKm),
    show: decimals(1),
    number: true,
  },
  {
    key: 'fuelUsedL',
    label: 'Fuel used (L)',
    value: (r) => numOrNull(r.fuelUsedL ?? r.fuelUsedLitres),
    show: decimals(1),
    number: true,
  },
  {
    key: 'mileageKmPerL',
    label: 'Mileage (km/L)',
    value: (r) => numOrNull(r.mileageKmPerL),
    show: decimals(2),
    number: true,
  },
];

export const TRIP_TABLE_COLUMNS = COLUMNS.map((c) => ({
  key: c.key,
  label: c.label,
  align: c.number || c.end ? 'right' : 'left',
  render: (r) => (c.show || text)(c.value(r)),
}));

export const TRIP_FILE_COLUMNS = COLUMNS.map(({ key, label, number }) => ({
  key,
  label,
  type: number ? 'number' : undefined,
}));

export const tripFileRow = (r) => Object.fromEntries(COLUMNS.map((c) => [c.key, c.value(r)]));

/** Trips, trucks, km and the typical time, over the rows on screen. */
export function tripTotals(rows) {
  const minutes = rows
    .map(tripMinutes)
    .filter((m) => m != null)
    .sort((a, b) => a - b);
  const mid = Math.floor(minutes.length / 2);
  const typical = !minutes.length
    ? null
    : minutes.length % 2
      ? minutes[mid]
      : Math.round((minutes[mid - 1] + minutes[mid]) / 2);
  return {
    trips: rows.length,
    trucks: new Set(rows.map((r) => r.vehicleNumber).filter(Boolean)).size,
    km: sumOf(rows, (r) => r.distanceKm),
    typicalMin: typical,
  };
}
