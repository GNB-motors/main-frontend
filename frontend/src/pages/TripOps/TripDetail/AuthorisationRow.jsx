import { AUTH_KINDS, AUTH_STATUS } from './authForm';
import { words } from '../shared/opsFormat';
import './tripDetail.css';

/** One authorisation being edited: kind, number, who issued it, validity, quantity, status. */
export default function AuthorisationRow({ row, index, invalid, onChange, onRemove }) {
  const id = (field) => `tdx-auth-${row.key}-${field}`;
  const set = (field) => (event) => onChange(row.key, field, event.target.value);
  return (
    <fieldset className="tops-form" aria-label={`Authorisation ${index + 1}`}>
      <div className="tops-field">
        <label htmlFor={id('kind')}>Kind</label>
        <select id={id('kind')} className="tops-select" value={row.kind} onChange={set('kind')}>
          {AUTH_KINDS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="tops-field">
        <label htmlFor={id('number')}>Number</label>
        <input
          id={id('number')}
          aria-label="Number"
          className="tops-input"
          value={row.number}
          onChange={set('number')}
        />
      </div>
      <div className="tops-field">
        <label htmlFor={id('issuedBy')}>Issued by</label>
        <input
          id={id('issuedBy')}
          aria-label="Issued by"
          className="tops-input"
          value={row.issuedBy}
          onChange={set('issuedBy')}
        />
      </div>
      <div className="tops-field">
        <label htmlFor={id('from')}>Valid from</label>
        <input
          id={id('from')}
          aria-label="Valid from"
          type="date"
          className="tops-input"
          value={row.validFrom}
          onChange={set('validFrom')}
        />
      </div>
      <div className="tops-field">
        <label htmlFor={id('upto')}>Valid until</label>
        <input
          id={id('upto')}
          aria-label="Valid until"
          type="date"
          className="tops-input"
          value={row.validUpto}
          onChange={set('validUpto')}
        />
      </div>
      <div className="tops-field">
        <label htmlFor={id('qty')}>Quantity allotted</label>
        <input
          id={id('qty')}
          aria-label="Quantity allotted"
          className="tops-input"
          inputMode="decimal"
          value={row.qtyAllotted}
          onChange={set('qtyAllotted')}
          aria-invalid={invalid}
        />
        {invalid ? <span className="tdx-error-text">Must be a number.</span> : null}
      </div>
      <div className="tops-field">
        <label htmlFor={id('status')}>Status</label>
        <select
          id={id('status')}
          className="tops-select"
          value={row.status}
          onChange={set('status')}
        >
          {AUTH_STATUS.map((status) => (
            <option key={status} value={status}>
              {words(status)}
            </option>
          ))}
        </select>
      </div>
      <div className="tops-field" style={{ justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="tops-btn tops-btn--sm tops-btn--danger"
          onClick={() => onRemove(row.key)}
        >
          Remove
        </button>
      </div>
    </fieldset>
  );
}
