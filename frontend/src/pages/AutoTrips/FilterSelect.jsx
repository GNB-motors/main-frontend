import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';

/** A dropdown that says what it filters: "SAP: All". */
export default function FilterSelect({ label, value, options, onChange }) {
  return (
    <div className="atx-tool atx-tool--select" role="group" aria-label={`${label} filter`}>
      <span className="atx-tool-name">{label}:</span>
      <SearchableSelect
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.key} value={option.key}>
            {option.label}
          </option>
        ))}
      </SearchableSelect>
    </div>
  );
}
