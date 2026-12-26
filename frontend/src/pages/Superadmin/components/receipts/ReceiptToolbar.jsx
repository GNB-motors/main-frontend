import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import { Search, Gauge, ShieldCheck, Calendar, X } from 'lucide-react';
import Skel from './Skel';
import { inboxViews, isOldServer, viewCount } from './inboxViews';

const ReceiptToolbar = ({
  status,
  setStatus,
  counts,
  loading,
  dateFilter,
  setDateFilter,
  odoFilter,
  setOdoFilter,
  anomalyFilter,
  setAnomalyFilter,
  activeFiltersCount,
  resetAllFilters,
  query,
  setQuery,
}) => (
  <div className="ra-toolbar">
    {/* The views of the inbox */}
    <div className="ra-tabs">
      {inboxViews(counts).map((view) => {
        const count = viewCount(view.key, counts);
        return (
          <button
            key={view.key}
            type="button"
            className={`ra-tab ${status === view.key ? 'is-active' : ''}`}
            aria-pressed={status === view.key}
            onClick={() => setStatus(view.key)}
          >
            {view.label}
            {count != null ? (
              <span className="ra-tab__count">{count}</span>
            ) : loading && view.key !== 'ALL' ? (
              <Skel w={20} h={16} round />
            ) : null}
          </button>
        );
      })}
    </div>

    {/* Filter Dropdowns Strip */}
    <div className="ra-filter-strip">
      {/* Date Preset Filter */}
      <div className="ra-select-wrap">
        <Calendar size={14} className="ra-select-icon" />
        <SearchableSelect
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter receipts by date range"
        >
          <option value="ALL">All dates</option>
          <option value="TODAY">Today</option>
          <option value="YESTERDAY">Yesterday</option>
          <option value="7DAYS">Last 7 days</option>
          <option value="30DAYS">Last 30 days</option>
        </SearchableSelect>
      </div>

      {/* Odometer Source Filter */}
      <div className="ra-select-wrap">
        <Gauge size={14} className="ra-select-icon" />
        <SearchableSelect
          value={odoFilter}
          onChange={(e) => setOdoFilter(e.target.value)}
          aria-label="Filter receipts by odometer source"
        >
          <option value="ALL">All odometers</option>
          <option value="TELEMATICS">📡 FleetEdge Auto</option>
          <option value="PHOTO">📸 Dash Photo OCR</option>
          <option value="MISSING">⚠️ Missing odometer</option>
        </SearchableSelect>
      </div>

      {/* Anomaly / Quality Filter */}
      <div className="ra-select-wrap">
        <ShieldCheck size={14} className="ra-select-icon" />
        <SearchableSelect
          value={anomalyFilter}
          onChange={(e) => setAnomalyFilter(e.target.value)}
          aria-label="Filter receipts by what the checks found"
        >
          <option value="ALL">All checks</option>
          {!isOldServer(counts) && <option value="UNUSUAL">Looks unusual</option>}
          <option value="NEEDS_REVIEW">Something missing or off</option>
          <option value="MATH_VERIFIED">Litres × rate matches</option>
        </SearchableSelect>
      </div>

      {/* Reset Filters if active */}
      {activeFiltersCount > 0 && (
        <button
          type="button"
          className="ra-clear-filters-btn"
          onClick={resetAllFilters}
          title="Reset all search and filters"
        >
          <X size={13} />
          Reset ({activeFiltersCount})
        </button>
      )}

      {/* Search Box */}
      <div className="ra-search">
        <span className="ra-search__icon">
          <Search size={15} />
        </span>
        <input
          type="text"
          placeholder="Search vehicle, driver, station, plate…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search receipts by vehicle, driver, station, or plate"
        />
        {query && (
          <button
            type="button"
            className="ra-search__clear"
            onClick={() => setQuery('')}
            title="Clear query"
            aria-label="Clear search input"
          >
            <X size={13} />
          </button>
        )}
      </div>
    </div>
  </div>
);

export default ReceiptToolbar;
