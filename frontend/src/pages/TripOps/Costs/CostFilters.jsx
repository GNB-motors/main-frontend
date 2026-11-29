import { useId } from 'react';
import { useApi } from '../../../hooks/useApi';
import { getVehicleList } from '../../../services/vehicleListService';
import OpsCard from '../shared/OpsCard';
import TagSelect from '../shared/TagSelect';
import './tripCosts.css';

/** Date range, truck and cost head, in their own card under the section head (skill §5). */
export default function CostFilters({ filters, onChange, onReset }) {
  const ids = { from: useId(), to: useId(), vehicle: useId(), tag: useId() };
  const { data: vehicles } = useApi((signal) => getVehicleList({ signal }), [], {
    scopeKey: 'vehicle-list',
  });
  const set = (patch) => onChange({ ...filters, ...patch });
  return (
    <OpsCard>
      <div className="tcx-filters">
        <div className="tops-field">
          <label htmlFor={ids.from}>From</label>
          <input
            id={ids.from}
            aria-label="From date"
            type="date"
            className="tops-input"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(event) => set({ from: event.target.value })}
          />
        </div>
        <div className="tops-field">
          <label htmlFor={ids.to}>To</label>
          <input
            id={ids.to}
            aria-label="To date"
            type="date"
            className="tops-input"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(event) => set({ to: event.target.value })}
          />
        </div>
        <div className="tops-field">
          <label htmlFor={ids.vehicle}>Truck</label>
          <select
            id={ids.vehicle}
            className="tops-select"
            value={filters.vehicleId}
            onChange={(event) => set({ vehicleId: event.target.value })}
          >
            <option value="">All trucks</option>
            {(vehicles || []).map((vehicle) => (
              <option key={vehicle._id} value={vehicle._id}>
                {vehicle.registrationNumber}
              </option>
            ))}
          </select>
        </div>
        <div className="tops-field">
          <label htmlFor={ids.tag}>Cost head</label>
          <TagSelect
            id={ids.tag}
            domain="COST"
            value={filters.tag}
            placeholder="All cost heads"
            onChange={(tag) => set({ tag: tag || '' })}
          />
        </div>
        <button type="button" className="tops-link tcx-filters-reset" onClick={onReset}>
          Reset filters
        </button>
      </div>
    </OpsCard>
  );
}
