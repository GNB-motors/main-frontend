import { useState } from 'react';
import { DialogFooter } from '@/components/ui/dialog';
import { checkGstin } from './gstin';
import { formFromSettings, formProblems, patchFromForm } from './locationGstModel';
import './locationGst.css';

/**
 * GSTIN, transporter id, the e-way bill portal login and the "registered on
 * GSP" step for one branch (handoff doc §3.7, A11). The saved password is shown
 * (hidden until Show is pressed) when the backend sends it; blank keeps the
 * saved one. What the user typed stays when the server refuses the save.
 */
export default function LocationGstForm({ settings, busy, onSubmit, onCancel, children }) {
  const [form, setForm] = useState(() => formFromSettings(settings));
  const [showPassword, setShowPassword] = useState(false);
  const set = (field) => (event) =>
    setForm((f) => ({
      ...f,
      [field]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    }));
  const gst = checkGstin(form.gstin);
  const problems = formProblems(form);
  const body = patchFromForm(form, settings);
  const nothingChanged = Object.keys(body).length === 0;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!problems.length && !nothingChanged) onSubmit(body);
      }}
    >
      <div className="lgst-body">
        <div className="tops-field">
          <label htmlFor="lgst-gstin">GSTIN</label>
          <input
            id="lgst-gstin"
            aria-label="GSTIN"
            className="tops-input lgst-gstin"
            value={form.gstin}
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
              ? 'Without a GSTIN no e-way bills are pulled for this branch.'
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
            value={form.transporterId}
            maxLength={15}
            autoComplete="off"
            placeholder="Only if this branch is not GST-registered"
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
              value={form.ewbUsername}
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
                value={form.ewbPassword}
                autoComplete="new-password"
                spellCheck={false}
                placeholder={
                  settings?.hasEwbPassword ? 'Saved · leave blank to keep' : 'Not saved yet'
                }
                disabled={busy}
                onChange={set('ewbPassword')}
              />
              <button
                type="button"
                className="tops-btn tops-btn--sm"
                aria-pressed={showPassword}
                aria-controls="lgst-pass"
                disabled={busy || !form.ewbPassword}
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
            checked={form.registeredOnGsp}
            disabled={busy}
            onChange={set('registeredOnGsp')}
          />
          <span>
            <b>Registered on the GSP.</b> On the e-way bill portal, under Registration › For GSP,
            add our GSP with this username. Tick this once it is done; until then the GST network
            may refuse the login.
          </span>
        </label>
        {children}
      </div>
      <DialogFooter>
        <button type="button" className="tops-btn tops-btn--sm" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="submit"
          className="tops-btn tops-btn--primary tops-btn--sm"
          disabled={busy || problems.length > 0 || nothingChanged}
        >
          {busy ? 'Saving…' : 'Save GST settings'}
        </button>
      </DialogFooter>
    </form>
  );
}
