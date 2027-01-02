import { formatDateTimeIST, formatInIST, istDayString } from '../../../utils/dateUtils';
import { formatDuration } from '../../../utils/redesign/format';
import { PLAUSIBLE_KMPL, isPlausibleKmPerL } from '../../Mileage/cycleRows';
import { enT } from '../copy';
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

// The English words are what a downloaded file carries. The table prints them
// in the app language (`trpUnnamed`) and explains them on hover (`trpUnnamedHint`).
export const UNNAMED_TURNAROUND = 'Unnamed turnaround';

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
export function loadedMileageDoubt(row, t = enT) {
  const kmPerL = numOrNull(row?.mileageKmPerL);
  if (kmPerL == null || isPlausibleKmPerL(kmPerL)) return null;
  return t('trpDoubt', { min: PLAUSIBLE_KMPL.min, max: PLAUSIBLE_KMPL.max });
}

/** Both ends of the drive, in full, for the hover on "Time on road". */
export const tripTimeDetails = (row, t = enT) => [
  t('trpLeft', { when: when(row?.leftAt ?? row?.date) ?? t('trpNotRecorded') }),
  t('trpReached', { when: when(row?.reachedAt) ?? t('trpNotRecorded') }),
];

const DISTANCE_SOURCE = { ROAD: 'Road', ODOMETER: 'Odometer', GPS_PATH: 'GPS path' };

/**
 * One list drives the table and the file, so they cannot drift apart. `value` is
 * what the file carries; `show` (or `screen`, from the row) is how the table
 * prints it. Times are written as Indian-time text: a spreadsheet date would be
 * read in the reader's own zone. `fileOnly` columns are in the file but not on
 * screen; `clip` marks names the table may cut short and say in full on hover.
 * `label` is the file's English heading; `labelKey` is the same heading in the
 * Reports words, which the table reads in the app language.
 *
 * The driver is the one the roster has on the truck, not a driver read off the
 * trip, so the column says "Assigned driver". A trip owns its loaded km and the
 * empty km back after unloading. The empty km before loading (`kmApproach`) is
 * the previous trip's empty km back under another name, so it is not a column:
 * shown beside it, the two get added and every empty km is counted twice.
 */
const COLUMNS = [
  {
    key: 'vehicleNumber',
    label: 'Vehicle',
    labelKey: 'colVehicle',
    value: (r) => r.vehicleNumber || null,
  },
  {
    key: 'driverName',
    label: 'Assigned driver',
    labelKey: 'assignedDriver',
    value: (r) => r.driverName || null,
    clip: true,
  },
  {
    key: 'from',
    label: 'Loaded at',
    labelKey: 'trpColFrom',
    value: (r) => r.from || null,
    clip: true,
  },
  {
    key: 'leftAt',
    label: 'Left loading',
    labelKey: 'trpColLeft',
    value: (r) => when(r.leftAt ?? r.date),
    screen: (r) => shortWhen(r.leftAt ?? r.date),
  },
  { key: 'to', label: 'Unloaded at', labelKey: 'trpColTo', value: unloadedAt, clip: true },
  // On screen the arrival is in the hover on "Time on road": a second full
  // date column pushed the km and diesel columns off a laptop screen.
  { key: 'reachedAt', label: 'Reached unloading', value: (r) => when(r.reachedAt), fileOnly: true },
  {
    key: 'minutes',
    label: 'Time on road',
    labelKey: 'trpColMinutes',
    value: (r) => {
      const min = tripMinutes(r);
      return min == null ? null : formatDuration(min);
    },
    end: true,
  },
  {
    key: 'distanceKm',
    label: 'Loaded km',
    labelKey: 'trpLoadedKm',
    value: (r) => numOrNull(r.distanceKm),
    show: decimals(1),
    number: true,
  },
  {
    key: 'kmReturn',
    label: 'Empty km back',
    labelKey: 'trpColReturn',
    value: (r) => numOrNull(r.kmReturn),
    show: decimals(0),
    number: true,
  },
  {
    key: 'fuelUsedL',
    label: 'Loaded diesel (L)',
    labelKey: 'trpColFuel',
    value: (r) => numOrNull(r.fuelUsedL ?? r.fuelUsedLitres),
    show: decimals(1),
    number: true,
  },
  {
    key: 'mileageKmPerL',
    label: 'Loaded km/L',
    labelKey: 'trpColKmpl',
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
  labelKey: c.labelKey,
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
  const both = rows.filter((r) => numOrNull(r.distanceKm) != null && numOrNull(r.kmReturn) != null);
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

/**
 * Loaded diesel and km/L over a set of trips. The km/L is Σ km ÷ Σ litres over
 * the trips that have both and whose own km/L a loaded truck can do; the rest
 * are counted in `kmPerLLeftOut`, not averaged in.
 */
export function loadedMileage(rows) {
  const fuelOf = (r) => numOrNull(r.fuelUsedL ?? r.fuelUsedLitres);
  const withFuel = rows.filter((r) => fuelOf(r) != null);
  const paired = rows.filter((r) => numOrNull(r.distanceKm) != null && fuelOf(r) > 0);
  const sound = paired.filter((r) => isPlausibleKmPerL(r.distanceKm / fuelOf(r)));
  const km = sumOf(sound, (r) => r.distanceKm);
  const litres = sumOf(sound, fuelOf);
  return {
    fuelL: sumOf(withFuel, fuelOf),
    fuelTrips: withFuel.length,
    kmPerL: km != null && litres > 0 ? km / litres : null,
    kmPerLTrips: sound.length,
    kmPerLLeftOut: paired.length - sound.length,
  };
}

/** How the trips can be rolled up. "Each trip" is the plain list. */
const TRIP_GROUPS = [
  { value: 'trip', labelKey: 'trpGrpTrip' },
  { value: 'vehicle', labelKey: 'trpGrpVehicle' },
  { value: 'day', labelKey: 'trpGrpDay' },
  { value: 'place', labelKey: 'trpGrpPlace' },
];

/** The "Show" filter, in the app language. */
export const tripGroupOptions = (t = enT) =>
  TRIP_GROUPS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }));

export const isTripGroup = (groupBy) =>
  groupBy !== 'trip' && TRIP_GROUPS.some((g) => g.value === groupBy);

const GROUP_KEY = {
  vehicle: (r) => r.vehicleNumber || null,
  // The day the truck left the loading place, in Indian time.
  day: (r) => ((r.leftAt ?? r.date) ? istDayString(r.leftAt ?? r.date) : null),
  place: (r) => r.from || null,
};
const GROUP_HEADING = { vehicle: 'colVehicle', day: 'trpHeadDay', place: 'trpHeadPlace' };
const GROUP_NOUN = { vehicle: 'trpNounVehicles', day: 'trpNounDays', place: 'trpNounPlaces' };
const UNNAMED_GROUP = { vehicle: 'trpNoVehicle', day: 'trpNoDay', place: 'trpNoPlace' };

export const tripGroupNoun = (groupBy, t = enT) => t(GROUP_NOUN[groupBy] || 'trpNounTrips');

/**
 * The trips rolled up by vehicle, day or loading place: the same rows as the
 * list, so a group's figures always add up to the trips under it. Vehicles and
 * places come busiest first; days newest first.
 */
export function groupTrips(rows, groupBy, t = enT) {
  const keyOf = GROUP_KEY[groupBy];
  if (!keyOf) return [];
  const buckets = new Map();
  rows.forEach((row) => {
    const key = keyOf(row) ?? '';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(row);
  });
  const groups = [...buckets].map(([key, list]) => ({
    key: key || 'none',
    label: !key
      ? t(UNNAMED_GROUP[groupBy])
      : groupBy === 'day'
        ? formatInIST(`${key}T12:00:00+05:30`, 'D MMM YYYY')
        : key,
    named: Boolean(key),
    ...tripTotals(list),
    ...loadedMileage(list),
  }));
  const byName = (a, b) => String(a.label).localeCompare(String(b.label));
  return groups.sort((a, b) => {
    if (a.named !== b.named) return a.named ? -1 : 1;
    if (groupBy === 'day') return a.key < b.key ? 1 : -1;
    return b.trips - a.trips || byName(a, b);
  });
}

const whole = (v) => (v == null ? DASH : Math.round(v).toLocaleString('en-IN'));
const tripsOf = (n, total, t) => t(total === 1 ? 'trpOfTripsOne' : 'trpOfTripsMany', { n, total });

/**
 * Columns of the rolled-up table and its file. `hint(group)` is what the hover
 * says: which trips a figure rests on, so a figure over some trips is not read
 * as all of them.
 */
export function tripGroupColumns(groupBy, t = enT) {
  return [
    {
      key: 'label',
      label: t(GROUP_HEADING[groupBy] || 'trpHeadGroup'),
      value: (g) => g.label,
      clip: groupBy === 'place',
    },
    { key: 'trips', label: t('trpColTrips'), value: (g) => g.trips, show: whole, number: true },
    ...(groupBy === 'vehicle'
      ? []
      : [
          {
            key: 'trucks',
            label: t('colTrucks'),
            value: (g) => g.trucks,
            show: whole,
            number: true,
          },
        ]),
    { key: 'km', label: t('trpLoadedKm'), value: (g) => g.km, show: whole, number: true },
    {
      key: 'emptyKm',
      label: t('trpColReturn'),
      value: (g) => g.emptyKm,
      show: whole,
      number: true,
      hint: () => [t('trpEmptyHow')],
    },
    {
      key: 'emptySharePct',
      label: t('trpColEmptyShare'),
      value: (g) => g.emptySharePct,
      show: (v) => (v == null ? DASH : `${v}%`),
      number: true,
      hint: (g) =>
        g.emptySharePct == null
          ? [t('trpShareNeeds')]
          : [t('trpShareHow'), t('trpShareOver', { trips: tripsOf(g.emptyTrips, g.trips, t) })],
    },
    {
      key: 'fuelL',
      label: t('trpColFuel'),
      value: (g) => g.fuelL,
      show: whole,
      number: true,
      hint: (g) =>
        g.fuelL == null
          ? [t('trpFuelNone')]
          : [t('trpFuelHow', { trips: tripsOf(g.fuelTrips, g.trips, t) })],
    },
    {
      key: 'kmPerL',
      label: t('trpColKmpl'),
      value: (g) => (g.kmPerL == null ? null : Number(g.kmPerL.toFixed(2))),
      show: decimals(2),
      number: true,
      hint: (g) =>
        g.kmPerL == null
          ? [t('trpKmplNeeds')]
          : [
              t('trpKmplHow', { trips: tripsOf(g.kmPerLTrips, g.trips, t) }),
              g.kmPerLLeftOut
                ? t('trpKmplLeftOut', {
                    n: g.kmPerLLeftOut,
                    min: PLAUSIBLE_KMPL.min,
                    max: PLAUSIBLE_KMPL.max,
                  })
                : null,
            ].filter(Boolean),
    },
    {
      key: 'typicalMin',
      label: t('trpTypical'),
      value: (g) => (g.typicalMin == null ? null : formatDuration(g.typicalMin)),
      number: true,
      hint: () => [t('trpTypicalHow')],
    },
  ];
}

// A downloaded file is English in every app language.

export const tripGroupFileColumns = (groupBy) =>
  tripGroupColumns(groupBy).map(({ key, label, number }) => ({
    key,
    label,
    type: number && key !== 'typicalMin' ? 'number' : undefined,
  }));

export const tripGroupFileRow = (groupBy) => {
  const columns = tripGroupColumns(groupBy);
  return (group) => Object.fromEntries(columns.map((c) => [c.key, c.value(group)]));
};
