import { FileText } from 'lucide-react';
import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import { paperFilterValue, parsePaperFilter } from './paperFilter';

/** Which document the state chips look at, and the button that clears the filter. */
export default function PaperDocSelect({ cols, value, onChange, shown, total }) {
  const filter = parsePaperFilter(value);
  return (
    <div className="v-dash-filter-dropdown-bar">
      <div className="v-dash-dropdown-wrapper">
        <label htmlFor="v-dash-doc-filter" className="v-dash-filter-label">
          <FileText size={15} color="#2563eb" aria-hidden="true" />
          <span>Document:</span>
        </label>
        <SearchableSelect
          id="v-dash-doc-filter"
          className="v-dash-filter-select"
          value={filter.doc}
          onChange={(e) => onChange(paperFilterValue({ ...filter, doc: e.target.value }))}
        >
          <option value="ALL">All documents</option>
          {cols.map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SearchableSelect>
      </div>
      {value !== 'ALL' && (
        <button type="button" className="v-dash-filter-reset-btn" onClick={() => onChange('ALL')}>
          Showing {shown} of {total} &middot; Clear Filter &times;
        </button>
      )}
    </div>
  );
}
