import { useId } from 'react';

const FIELDS = [
  { key: 'licenseNumber', label: 'Licence number', type: 'text', placeholder: 'As on the licence' },
  { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
  { key: 'licenseExpiryDate', label: 'Valid till (transport)', type: 'date' },
];

/**
 * The three facts of a driving licence. Used in the side panel of the Compliance page and in
 * the employee form, which each bring their own classes.
 */
export default function LicenceFields({ value, onChange, disabled = false, classes }) {
  const id = useId();
  return FIELDS.map(({ key, label, type, placeholder }) => (
    <div key={key} className={classes.field}>
      <label htmlFor={`${id}-${key}`} className={classes.label}>
        {label}
      </label>
      <input
        id={`${id}-${key}`}
        type={type}
        aria-label={label}
        className={classes.input}
        value={value[key] || ''}
        onChange={(event) => onChange(key, event.target.value)}
        placeholder={placeholder}
        maxLength={type === 'text' ? 32 : undefined}
        autoComplete="off"
        disabled={disabled}
      />
    </div>
  ));
}
