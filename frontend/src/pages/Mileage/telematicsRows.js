import { canonicalManufacturer } from '../Profile/vehicleManufacturerOptions';

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * The telematics table's rows: narrowed by make and plate search, then sorted
 * over the WHOLE fleet before paging. Busiest trucks first by default; a
 * missing value always sorts last, whichever way the column is sorted, and
 * among those a truck that reported comes before one that sent nothing.
 */
export default function telematicsRows(
  vehicles,
  { manufacturer = '', search = '', sortBy = 'odometerKm', order = 'desc' } = {},
) {
  const needle = search.replace(/\s+/g, '').toUpperCase();
  const sign = order === 'asc' ? 1 : -1;
  return (Array.isArray(vehicles) ? vehicles : [])
    .filter((v) => v?.registrationNumber)
    .filter((v) => !manufacturer || canonicalManufacturer(v.manufacturer) === manufacturer)
    .filter(
      (v) => !needle || v.registrationNumber.replace(/\s+/g, '').toUpperCase().includes(needle),
    )
    .sort((a, b) => {
      const x = a[sortBy];
      const y = b[sortBy];
      if (finite(x) !== finite(y)) return finite(x) ? -1 : 1;
      if (finite(x) && x !== y) return (x - y) * sign;
      if (Boolean(a.hasData) !== Boolean(b.hasData)) return a.hasData ? -1 : 1;
      return a.registrationNumber.localeCompare(b.registrationNumber);
    });
}
