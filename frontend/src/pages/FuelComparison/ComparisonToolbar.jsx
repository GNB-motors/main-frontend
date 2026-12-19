import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import { Search, X } from 'lucide-react';
import ToolbarPortal from '../../components/ui/ToolbarPortal';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'flagged', label: 'Flagged' },
  { key: 'review', label: 'Needs Review' },
  { key: 'clean', label: 'Verified Clean' },
];

const DATE_PRESETS = [
  { key: 'ALL', label: 'All Dates' },
  { key: 'TODAY', label: 'Today' },
  { key: 'YESTERDAY', label: 'Yesterday' },
  { key: '7DAYS', label: 'Last 7 Days' },
  { key: '30DAYS', label: 'Last 30 Days' },
  { key: 'CUSTOM', label: 'Custom Range' },
];

const VARIANCE_OPTIONS = [
  { key: 'ALL', label: 'All Variances' },
  { key: 'OVERBILLED', label: 'Flagged Overbilling' },
  { key: 'CLEAN', label: 'Within Tolerance' },
  { key: 'NO_DATA', label: 'No Telematics' },
];

/** Status tabs plus the date, variance and search filters above the comparison table. */
const ComparisonToolbar = ({
  activeTab,
  setActiveTab,
  setPage,
  tabCounts,
  hubRange,
  datePreset,
  handlePresetChange,
  inputFromDate,
  setInputFromDate,
  inputToDate,
  setInputToDate,
  varianceFilter,
  setVarianceFilter,
  searchQuery,
  setSearchQuery,
  activeFilterCount,
  handleResetFilters,
  scopeNote = '',
  statusError = null,
  onRetryStatus = null,
  embedded = false,
  toolbarTarget = null,
  actions = null,
}) => {
  if (embedded)
    return (
      <>
        <ToolbarPortal target={toolbarTarget} className="mhub-toolbar">
          <label className="mhub-field mhub-search-field">
            <span>Search records</span>
            <span className="mhub-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search plate or driver"
                placeholder="Truck or driver"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setPage(1);
                }}
              />
            </span>
          </label>
          <label className="mhub-field">
            <span>Audit status</span>
            <select
              value={activeTab}
              onChange={(event) => {
                setActiveTab(event.target.value);
                setPage(1);
              }}
            >
              {STATUS_TABS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                  {tabCounts[item.key] == null ? '' : ` (${tabCounts[item.key]})`}
                </option>
              ))}
            </select>
          </label>
          <label className="mhub-field">
            <span>Variance</span>
            <select
              aria-label="Filter by variance severity"
              value={varianceFilter}
              onChange={(event) => {
                setVarianceFilter(event.target.value);
                setPage(1);
              }}
            >
              {VARIANCE_OPTIONS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          {activeFilterCount > 0 && (
            <button type="button" className="pshell-btn" onClick={handleResetFilters}>
              Clear filters
            </button>
          )}
          <div className="mhub-table-actions">{actions}</div>
        </ToolbarPortal>
        {scopeNote && (
          <p className="mhub-note">
            {scopeNote}
            {statusError && onRetryStatus && (
              <button type="button" className="pshell-btn" onClick={onRetryStatus}>
                Retry audit totals
              </button>
            )}
          </p>
        )}
      </>
    );
  return (
    <div className="fc-toolbar">
      {/* Status Tabs */}
      <div className="fc-tabs" role="tablist">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={activeTab === t.key}
            className={`fc-tab ${activeTab === t.key ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab(t.key);
              setPage(1);
            }}
          >
            <span>{t.label}</span>
            {tabCounts[t.key] != null && (
              <span
                className={`fc-tab__count ${
                  (t.key === 'flagged' || t.key === 'review') && tabCounts[t.key] > 0
                    ? 'fc-tab__count--alert'
                    : ''
                }`}
              >
                {tabCounts[t.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Inline Filter Controls */}
      <div className="fc-filters-row">
        {/* Date Preset (the /mileage hub supplies its own dates) */}
        {!hubRange && (
          <div className="fc-select-wrap">
            <SearchableSelect
              value={datePreset}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="fc-select fc-select--compact"
              aria-label="Filter by date range"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </SearchableSelect>
          </div>
        )}

        {/* Custom Dates */}
        {!hubRange && datePreset === 'CUSTOM' && (
          <div className="fc-custom-dates">
            <input
              type="date"
              className="fc-date-input"
              value={inputFromDate}
              onChange={(e) => setInputFromDate(e.target.value)}
              aria-label="From date"
            />
            <span className="fc-date-sep">→</span>
            <input
              type="date"
              className="fc-date-input"
              value={inputToDate}
              onChange={(e) => setInputToDate(e.target.value)}
              aria-label="To date"
            />
          </div>
        )}

        {/* Variance Severity */}
        <div className="fc-select-wrap">
          <SearchableSelect
            value={varianceFilter}
            onChange={(e) => {
              setVarianceFilter(e.target.value);
              setPage(1);
            }}
            className="fc-select fc-select--compact"
            aria-label="Filter by variance severity"
          >
            {VARIANCE_OPTIONS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </SearchableSelect>
        </div>

        {/* Search Box */}
        <div className="fc-search-box">
          <Search size={13} className="fc-search-icon" />
          <input
            type="text"
            className="fc-search-input"
            aria-label="Search plate or driver"
            placeholder="Search plate or driver…"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
          />
          {searchQuery && (
            <button
              type="button"
              className="fc-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Reset Filters */}
        {activeFilterCount > 0 && (
          <button
            type="button"
            className="fc-btn-reset"
            onClick={handleResetFilters}
            title="Reset all filters"
          >
            Reset
          </button>
        )}
      </div>

      {/* Which numbers these are — the counts and the table do not share a scope. */}
      {scopeNote ? (
        <div className="fc-count-scope">
          <span>{scopeNote}</span>
          {statusError ? (
            <span className="fc-count-scope__error">
              Audit totals unavailable
              {onRetryStatus ? (
                <button type="button" className="fc-btn-reset" onClick={onRetryStatus}>
                  Retry
                </button>
              ) : null}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export default ComparisonToolbar;
