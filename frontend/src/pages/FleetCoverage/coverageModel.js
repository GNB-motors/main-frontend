/**
 * Pure logic behind /fleet-coverage and the coverage card in Settings: which
 * trucks there are, the page's numbers, the filters, and the one thing to do
 * about each truck. No fetch and no rendering, so it is tested as plain functions.
 */
import { isAddableRegistration } from './fleetCoverageActions.js';

/** The GPS providers, in the order of the table's columns. */
export const COVERAGE_PROVIDERS = [
  { key: 'fleetEdge', label: 'FleetEdge' },
  { key: 'ialert', label: 'iALERT' },
  { key: 'wheelseye', label: 'WheelsEye' },
];

const hasGps = (truck) => COVERAGE_PROVIDERS.some(({ key }) => truck.providers?.[key]);

/** The lists of a backend that does not send `trucks` yet, as rows of the same table. */
function trucksFromLists(data) {
  const row = (v, inFleet, provider) => ({
    registrationNumber: isAddableRegistration(v.registrationNumber) ? v.registrationNumber : null,
    vin: v.vin ?? null,
    model: v.vehicleModel ?? v.model ?? null,
    manufacturer: v.manufacturer ?? null,
    status: v.status ?? null,
    inFleet,
    providers: provider ? { [provider]: true } : {},
    lastSignalAt: null,
  });
  return [
    ...(data.linked || []).map((v) =>
      row(v, true, v.telematicsProvider === 'IALERT' ? 'ialert' : 'fleetEdge'),
    ),
    ...(data.onlyInFleetEdge || []).map((v) => row(v, false, 'fleetEdge')),
    ...(data.onlyInIalert || []).map((v) => row(v, false, 'ialert')),
    ...(data.onlyInFleetMaster || []).map((v) => row(v, true, null)),
  ];
}

// The trucks that need something come first; within a group the order stays.
const rank = (truck) => {
  if (!truck.inFleet) return 0;
  return hasGps(truck) ? 2 : 1;
};

/** Every truck once, the ones with something to do first. */
export function trucksOf(data) {
  if (!data) return [];
  const trucks = data.trucks || trucksFromLists(data);
  return [...trucks].sort((a, b) => rank(a) - rank(b));
}

/** The numbers as the server counted them; null means "not known", never 0. */
export function coverageNumbers(data) {
  const s = data?.summary || {};
  return {
    inFleet: s.inFleetMaster ?? null,
    reportingNow: s.reportingNow ?? null,
    notInFleet: s.notInFleet ?? null,
    inFleetNoGps: s.inFleetNoGps ?? null,
    onGps: s.onGps ?? null,
    coveragePct: s.coveragePct ?? null,
  };
}

/** A number of old rows left out of every count, so the page can say so. */
export const leftOutCount = (data) =>
  (data?.summary?.staleFleetEdge || 0) + (data?.summary?.staleIalert || 0);

const SHOW = {
  notInFleet: (truck) => !truck.inFleet,
  inFleetNoGps: (truck) => Boolean(truck.inFleet) && !hasGps(truck),
  silent: (truck) => Boolean(truck.inFleet) && hasGps(truck) && truck.reporting === false,
};

const SHOW_LABEL = {
  notInFleet: 'Not in your fleet yet',
  inFleetNoGps: 'In your fleet, no GPS',
  silent: 'GPS not sending',
};

const onProvider = (key) => (truck) => Boolean(truck.providers?.[key]);

/** The filters that match at least one truck, with their counts. */
export function filterChips(trucks) {
  const chips = [
    ...Object.keys(SHOW).map((key) => ({ key, label: SHOW_LABEL[key], test: SHOW[key] })),
    ...COVERAGE_PROVIDERS.map(({ key, label }) => ({ key, label, test: onProvider(key) })),
  ];
  return chips
    .map(({ test, ...chip }) => ({ ...chip, count: trucks.filter(test).length }))
    .filter((chip) => chip.count > 0);
}

const isProvider = (key) => COVERAGE_PROVIDERS.some((provider) => provider.key === key);

/** One "what is wrong" filter and one provider at a time; a second press takes it off. */
export function toggleFilter(selected, key) {
  if (selected.includes(key)) return selected.filter((k) => k !== key);
  return [...selected.filter((k) => isProvider(k) !== isProvider(key)), key];
}

/** The trucks that match the search and every chosen filter. */
export function filterTrucks(trucks, { q = '', filters = [] } = {}) {
  const needle = q.trim().toLowerCase();
  const tests = filters.map((key) => SHOW[key] || onProvider(key));
  return trucks.filter(
    (truck) =>
      tests.every((test) => test(truck)) &&
      (!needle ||
        [truck.registrationNumber, truck.vin, truck.model, truck.manufacturer].some((value) =>
          String(value ?? '')
            .toLowerCase()
            .includes(needle),
        )),
  );
}

/**
 * The one next step for a truck:
 *   add       everything is known, one press adds it
 *   ialert    iALERT knows the truck by its VIN, one press adds and links it
 *   details   something is missing (plate, model or make): ask for it
 *   reconnect the truck is in the fleet and the login of its GPS account ended
 *   null      nothing to do
 */
export function truckAction(truck, deadLink = null) {
  if (truck.inFleet) return deadLink ? 'reconnect' : null;
  if (!isAddableRegistration(truck.registrationNumber)) return 'details';
  if (truck.providers?.ialert && truck.vin) return 'ialert';
  return truck.model && truck.manufacturer ? 'add' : 'details';
}

/** A plate or a VIN identifies a truck; the position is the last resort. */
export const truckKey = (truck, index) =>
  truck.vehicleId || truck.registrationNumber || truck.vin || `truck-${index}`;
