import { useId } from 'react';
import { tagOptions } from '../shared/tagOptions';
import './tripOpsSetup.css';

/** Tick the document kinds (DOC_KIND paths) a pack asks for. */
export default function PaperChecklist({ label, tags, value, onChange }) {
  const groupId = useId();
  const options = tagOptions(tags);
  const toggle = (path) =>
    onChange(value.includes(path) ? value.filter((p) => p !== path) : [...value, path]);
  return (
    <fieldset className="tops-field tops-field--wide" aria-labelledby={groupId}>
      <legend id={groupId} className="tops-field-hint">
        {label} · {value.length} chosen
      </legend>
      <div className="tsx-checks">
        {options.map((option) => (
          <label key={option.value} className="tsx-check">
            <input
              type="checkbox"
              aria-label={option.plainLabel}
              checked={value.includes(option.value)}
              onChange={() => toggle(option.value)}
            />
            {option.plainLabel}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
