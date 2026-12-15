import { useId } from 'react';
import { Search } from 'lucide-react';
import SearchableSelect from '../../components/SearchableDropdown/SearchableSelect';
import { Input } from '../../components/ui/input';

export default function DefLedgerFilters({
  source,
  sources,
  onSourceChange,
  status,
  statuses,
  onStatusChange,
  freshness,
  freshnessOptions,
  onFreshnessChange,
  search,
  onSearchChange,
  loading = false,
}) {
  const id = useId();
  return (
    <div className="def-ledger-filters">
      <div className="def-ledger-filter">
        <label htmlFor={`${id}-source`}>Source</label>
        <SearchableSelect
          id={`${id}-source`}
          value={source || null}
          onValueChange={(value) => onSourceChange(value || '')}
          placeholder={loading ? 'Loading sources…' : 'All sources'}
          disabled={loading}
          aria-busy={loading}
        >
          <option value={null}>All sources</option>
          {sources.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SearchableSelect>
      </div>
      <div className="def-ledger-filter">
        <label htmlFor={`${id}-status`}>Status</label>
        <SearchableSelect id={`${id}-status`} value={status} onValueChange={onStatusChange}>
          {statuses.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label} ({option.count})
            </option>
          ))}
        </SearchableSelect>
      </div>
      <div className="def-ledger-filter">
        <label htmlFor={`${id}-freshness`}>Freshness</label>
        <SearchableSelect
          id={`${id}-freshness`}
          value={freshness}
          onValueChange={onFreshnessChange}
        >
          {freshnessOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label} ({option.count})
            </option>
          ))}
        </SearchableSelect>
      </div>
      <div className="def-ledger-search">
        <Search size={14} aria-hidden="true" />
        <Input
          aria-label="Search vehicle plate"
          placeholder="Search vehicle plate…"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>
    </div>
  );
}
