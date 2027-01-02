import { formatDateTimeIST, formatInIST } from '../../../utils/dateUtils';
import { formatDuration } from '../../../utils/redesign/format';
import { PLAUSIBLE_KMPL, isPlausibleKmPerL } from '../../Mileage/cycleRows';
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
// On screen the year is the date filter's, so the cell stays short: "2 Jan, 12:28 pm".
const shortWhen = (v) => (v ? formatInIST(v, 'D MMM, h:mm a') : null);

/** Rows per page: the compact frame shows one-line rows, so a screen holds more. */
export const TRIP_REPORT_PAGE_SIZE = 25;

export const UNNAMED_TURNAROUND = 'Unnamed turnaround';
export const UNNAMED_TURNAROUND_HINT =
  'Where the truck turned back. No named place is saved at this spot.';

/**
 * Where the truck unloaded. About half the trips end at a turnaround the system
 * inferred, which has no name: that is said in words, not shown as a blank.
 */
export function unloadedAt(row) {
  if (row?.to) return row.to;
  return row?.dropSource === 'INFERRED_TURNAROUND' ? UNNAMED_TURNAROUND : null;
}

/**
 * Why a loaded km/L needs a second look, or null. A loaded truck cannot do a
 * figure outside the band, so the diesel read on that leg is the likely cause;
 * the figure stays on screen, marked, and is not hidden or replaced.
 */
export function loadedMileageDoubt(row) {
  const kmPerL = numOrNull(row?.mileageKmPerL);
  if (kmPerL == null || isPlausibleKmPerL(kmPerL)) return null;
  return `Outside ${PLAUSIBLE_KMPL.min}–${PLAUSIBLE_KMPL.max} km/L, which a loaded truck cannot do. The diesel reading on this leg is probably incomplete.`;
}

/** Both ends of the drive, in full, for the hover on "Time on road". */
export const tripTimeDetails = (row) => [
  `Left loading: ${when(row?.leftAt ?? row?.date) ?? 'not recorded'}`,
  `Reached unloading: ${when(row?.reachedAt) ?? 'not recorded'}`,
];

const DISTANCE_SOURCE = { ROAD: 'Road', ODOMETER: 'Odometer', GPS_PATH: 'GPS path' };

/**
 * One list drives the table and the file, so they cannot drift apart. `value` is
 * what the file carries; `show` (or `screen`, from the row) is how the table
 * prints it. Times are written as Indian-time text: a spreadsheet date would be
 * read in the reader's own zone. `fileOnly` columns are in the file but not on
 * screen; `clip` marks names the table may cut short and say in full on hover.
 *
 * The driver is the one the roster has on the truck, not a driver read off the
 * trip, so the column says "Assigned driver". A trip owns its loaded km and the
 * empty km back after unloading. The empty km before loading (`kmApproach`) is
 * the previous trip's empty km back under another name, so it is not a column:
 * shown beside it, the two get added and every empty km is counted twice.
 */
const COLUMNS = [
  { key: 'vehicleNumber', label: 'Vehicle', value: (r) => r.vehicleNumber || null },
  {
    key: 'driverName',
    label: 'Assigned driver',
    value: (r) => r.driverName || null,
    clip: true,
  },
  { key: 'from', label: 'Loaded at', value: (r) => r.from || null, clip: true },
  {
    key: 'leftAt',
    label: 'Left loading',
    value: (r) => when(r.leftAt ?? r.date),
    screen: (r) => shortWhen(r.leftAt ?? r.date),
  },
  { key: 'to', label: 'Unloaded at', value: unloadedAt, clip: true },
  // On screen the arrival is in the hover on "Time on road": a second full
  // date column pushed the km and diesel columns off a laptop screen.
  { key: 'reachedAt', label: 'Reached unloading', value: (r) => when(r.reachedAt), fileOnly: true },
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
    label: 'Loaded km',
    value: (r) => numOrNull(r.distanceKm),
    show: decimals(1),
    number: true,
  },
  {
    key: 'kmReturn',
    label: 'Empty km back',
    value: (r) => numOrNull(r.kmReturn),
    show: decimals(0),
    number: true,
  },
  {
    key: 'fuelUsedL',
    label: 'Loaded diesel (L)',
    value: (r) => numOrNull(r.fuelUsedL ?? r.fuelUsedLitres),
    show: decimals(1),
    number: true,
  },
  {
    key: 'mileageKmPerL',
    label: 'Loaded km/L',
    value: (r) => numOrNull(r.mileageKmPerL),
    show: decimals(2),
    number: true,
  },
  {
    key: 'distanceSource',
    label: 'Loaded km source',
    value: (r) => DISTANCE_SOURCE[r.distanceSource] || null,
    fileOnly: true,
  },
  {
    key: 'odometerStart',
    label: 'Odometer at loading',
    value: (r) => numOrNull(r.odometerStart),
    number: true,
    fileOnly: true,
  },
  {
    key: 'odometerEnd',
    label: 'Odometer at unloading',
    value: (r) => numOrNull(r.odometerEnd),
    number: true,
    fileOnly: true,
  },
];

export const TRIP_TABLE_COLUMNS = COLUMNS.filter((c) => !c.fileOnly).map((c) => ({
  key: c.key,
  label: c.label,
  align: c.number || c.end ? 'right' : 'left',
  number: Boolean(c.number || c.end),
  clip: Boolean(c.clip),
  render: (r) => (c.screen ? text(c.screen(r)) : (c.show || text)(c.value(r))),
}));

export const TRIP_FILE_COLUMNS = COLUMNS.map(({ key, label, number }) => ({
  key,
  label,
  type: number ? 'number' : undefined,
}));

export const tripFileRow = (r) => Object.fromEntries(COLUMNS.map((c) => [c.key, c.value(r)]));

/**
 * Trips, trucks, km and the typical time, over the rows on screen. Empty km is
 * the km driven back after unloading. Its share is worked out only over the
 * trips where both the loaded and the empty km were measured (`emptyTrips`), so
 * a trip with no empty figure does not pass as a trip with no empty running.
 */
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
  const both = rows.filter(
    (r) => numOrNull(r.distanceKm) != null && numOrNull(r.kmReturn) != null,
  );
  const loadedOnBoth = sumOf(both, (r) => r.distanceKm);
  const emptyOnBoth = sumOf(both, (r) => r.kmReturn);
  return {
    trips: rows.length,
    trucks: new Set(rows.map((r) => r.vehicleNumber).filter(Boolean)).size,
    km: sumOf(rows, (r) => r.distanceKm),
    emptyKm: sumOf(rows, (r) => r.kmReturn),
    emptyTrips: both.length,
    emptySharePct:
      both.length && loadedOnBoth + emptyOnBoth > 0
        ? Math.round((emptyOnBoth / (loadedOnBoth + emptyOnBoth)) * 100)
        : null,
    typicalMin: typical,
  };
}
