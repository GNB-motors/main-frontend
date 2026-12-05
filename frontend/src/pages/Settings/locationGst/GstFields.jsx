import { useState } from 'react';
import { checkGstin } from './gstin';
import './locationGst.css';

/**
 * The fields of one GST registration: GSTIN (checked as it is typed),
 * transporter id, the e-way bill portal login and the "registered on GSP"
 * step. The password is write-only: the saved one is never shown or sent to
 * the browser; a typed value replaces it, blank keeps it. Show reveals only
 * what is being typed. Controlled: `values` + `onChange(field, value)`.
 */
export default function GstFields({ values, onChange, busy, hasSavedPassword }) {
  const [showPassword, setShowPassword] = useState(false);
  const gst = checkGstin(values.gstin);
  const set = (field) => (event) =>
    onChange(field, event.target.type === 'checkbox' ? event.target.checked : event.target.value);
  return (
    <>
      <div className="tops-field">
        <label htmlFor="lgst-gstin">GSTIN</label>
        <input
          id="lgst-gstin"
          aria-label="GSTIN"
          className="tops-input lgst-gstin"
          value={values.gstin}
          maxLength={15}
          autoComplete="off"
          spellCheck={false}
          placeholder="15 characters, e.g. 19AAAAA0000A1Z5"
          disabled={busy}
          onChange={set('gstin')}
        />
        <span
          className={`lgst-check${gst.empty ? '' : gst.valid ? ' is-ok' : ' is-bad'}`}
          aria-live="polite"
        >
          {gst.empty
            ? 'The GSTIN your customers name as transporter on their e-way bills.'
            : gst.valid
              ? `Looks right · state code ${gst.stateCode}`
              : gst.reason}
        </span>
      </div>
      <div className="tops-field">
        <label htmlFor="lgst-transporter">Transporter id (TRANSIN)</label>
        <input
          id="lgst-transporter"
          aria-label="Transporter id"
          className="tops-input lgst-gstin"
          value={values.transporterId}
          maxLength={15}
          autoComplete="off"
          placeholder="Only if you have one besides the GSTIN"
          disabled={busy}
          onChange={set('transporterId')}
        />
      </div>
      <div className="tops-form">
        <div className="tops-field">
          <label htmlFor="lgst-user">E-way bill portal username</label>
          <input
            id="lgst-user"
            aria-label="E-way bill portal username"
            className="tops-input"
            value={values.ewbUsername}
            autoComplete="off"
            disabled={busy}
            onChange={set('ewbUsername')}
          />
        </div>
        <div className="tops-field">
          <label htmlFor="lgst-pass">E-way bill portal password</label>
          <div className="lgst-pass">
            <input
              id="lgst-pass"
              aria-label="E-way bill portal password"
              type={showPassword ? 'text' : 'password'}
              className="tops-input"
              value={values.ewbPassword}
              autoComplete="new-password"
              spellCheck={false}
              placeholder={hasSavedPassword ? 'Saved · type a new one to replace' : 'Not saved yet'}
              disabled={busy}
              onChange={set('ewbPassword')}
            />
            <button
              type="button"
              className="tops-btn tops-btn--sm"
              aria-pressed={showPassword}
              aria-controls="lgst-pass"
              disabled={busy || !values.ewbPassword}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>
      </div>
      <label className="lgst-step" htmlFor="lgst-gsp">
        <input
          id="lgst-gsp"
          aria-label="Registered on the GSP"
          type="checkbox"
          checked={values.registeredOnGsp}
          disabled={busy}
          onChange={set('registeredOnGsp')}
        />
        <span>
          <b>Registered on the GSP.</b> On the e-way bill portal, under Registration › For GSP, add
          our GSP with this username. Tick this once it is done; until then the GST network may
          refuse the login.
        </span>
      </label>
    </>
  );
}
