import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import { useApi } from '../../../hooks/useApi';
import { getVehicleList } from '../../../services/vehicleListService';

/**
 * The fleet's trucks in a searchable picker (the shared, cached vehicle list).
 * `allLabel` adds an "all trucks" first option for filters.
 */
export default function VehicleSelect({ id, value, onChange, allLabel = null, required = false }) {
  const { data, loading, error } = useApi((signal) => getVehicleList({ signal }), [], {
    scopeKey: 'vehicle-list',
  });
  const vehicles = (Array.isArray(data) ? data : [])
    .filter((v) => v._id || v.id)
    .slice()
    .sort((a, b) => String(a.registrationNumber).localeCompare(String(b.registrationNumber)));
  return (
    <SearchableSelect
      id={id}
      value={value || ''}
      required={required}
      disabled={loading}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">
        {loading
          ? 'Loading trucks…'
          : error
            ? 'Trucks could not load'
            : allLabel || 'Choose a truck'}
      </option>
      {vehicles.map((v) => (
        <option key={v._id || v.id} value={v._id || v.id}>
          {v.registrationNumber || 'Unnamed truck'}
        </option>
      ))}
    </SearchableSelect>
  );
}
