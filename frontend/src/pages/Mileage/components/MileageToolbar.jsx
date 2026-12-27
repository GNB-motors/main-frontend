import { Search } from 'lucide-react';
import ManufacturerFilter from '../../../components/filters/ManufacturerFilter';
import HubPeriodPicker from './HubPeriodPicker';
import './mileageToolbar.css';

/**
 * The one row of controls above the table: period, make and search. The open
 * view adds its own controls to the same row through `toolbarRef`.
 */
export default function MileageToolbar({
  toolbarRef,
  period,
  fleet,
  onManufacturer,
  search,
  searchHint,
  onSearch,
}) {
  return (
    <div className="mhub-toolbar mtool" ref={toolbarRef} aria-label="View controls">
      <HubPeriodPicker {...period} />
      {fleet.choosable ? (
        <ManufacturerFilter
          value={fleet.manufacturer}
          checklist={fleet.makes.length > 2}
          fleetMakes={fleet.makes}
          fleetLoading={fleet.loading}
          fleetError={fleet.failed}
          onRetryFleet={fleet.refetch}
          onChange={onManufacturer}
        />
      ) : null}
      {searchHint ? (
        <label className="mhub-field mhub-search-field">
          <span>Search records</span>
          <span className="mhub-search">
            <Search size={15} className="mhub-search-icon" aria-hidden />
            <input
              type="search"
              aria-label={searchHint}
              placeholder={searchHint}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
            />
          </span>
        </label>
      ) : null}
    </div>
  );
}
