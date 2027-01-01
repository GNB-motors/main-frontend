import { canonicalManufacturer } from '../Profile/vehicleManufacturerOptions';

const UNKNOWN = 'UNKNOWN';
const splitMakes = (text) => (text || '').split(',').filter(Boolean).map(canonicalManufacturer);
const makeOf = (vehicle) => canonicalManufacturer(vehicle?.manufacturer) || UNKNOWN;

/** True when a truck is of one of the makes in `manufacturer` ('' = every make). */
export function isOfMake(vehicle, manufacturer) {
  const makes = splitMakes(manufacturer);
  return !makes.length || makes.includes(makeOf(vehicle));
}

/**
 * The makes of a fleet and the ones the page is narrowed to.
 *
 * A fleet with one make has nothing to choose, so its page is never narrowed:
 * a filter that is not on the screen must not hide anything. `vehicles` is null
 * until the truck list has loaded; the address is then taken at its word.
 */
export function makeScope(vehicles, requested) {
  const asked = splitMakes(requested);
  if (!vehicles) return { makes: [], manufacturer: asked.sort().join(',') };
  const makes = [...new Set(vehicles.map(makeOf))].filter((make) => make !== UNKNOWN).sort();
  if (makes.length < 2) return { makes, manufacturer: '' };
  const chosen = makes.filter((make) => asked.includes(make));
  // Two makes are a plain "one or all" list, three or more a checklist.
  return { makes, manufacturer: (makes.length === 2 ? chosen.slice(0, 1) : chosen).join(',') };
}
