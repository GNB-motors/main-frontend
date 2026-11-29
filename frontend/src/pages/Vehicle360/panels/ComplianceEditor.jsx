import { useId, useState } from 'react';
import { useOpsMutation } from '../../TripOps/shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsError from '../../TripOps/shared/OpsError';
import { isConflict } from '../../TripOps/shared/opsErrors';
import { COMPLIANCE_PORTALS, editableRow, registrationsPayload } from './complianceModel';
import './vehicleCompliance.css';

/**
 * Edit the whole registration list and save it in one PUT with the `rev` it
 * was read at. If someone else saved first the server answers 409; the panel
 * reloads their version and this editor opens on it.
 */
export default function ComplianceEditor({
  vehicleId,
  registrations,
  rev,
  onCancel,
  onSaved,
  onConflict,
}) {
  const uid = useId();
  const [rows, setRows] = useState(() =>
    registrations.length ? registrations.map(editableRow) : [editableRow()],
  );
  const save = useOpsMutation(TripOpsService.saveVehicleCompliance, {
    scopeOf: (p) => p.vehicleId,
  });
  const update = (key, patch) =>
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const submit = async (event) => {
    event.preventDefault();
    try {
      await save.mutate({ vehicleId, rev, registrations: registrationsPayload(rows) });
      onSaved();
    } catch (err) {
      if (isConflict(err)) onConflict();
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="vcmp-rows">
        {rows.map((row, index) => {
          const f = (name) => `${uid}-${row.key}-${name}`;
          return (
            <fieldset key={row.key} className="vcmp-row" aria-label={`Registration ${index + 1}`}>
              <div className="tops-field">
                <label htmlFor={f('portal')}>Portal</label>
                <select
                  id={f('portal')}
                  className="tops-select"
                  value={row.portal}
                  onChange={(event) => {
                    const portal = COMPLIANCE_PORTALS.find((p) => p.id === event.target.value);
                    update(row.key, {
                      portal: event.target.value,
                      ...(portal?.state && !row.state ? { state: portal.state } : {}),
                    });
                  }}
                >
                  {COMPLIANCE_PORTALS.map((portal) => (
                    <option key={portal.id} value={portal.id}>
                      {portal.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="tops-field">
                <label htmlFor={f('state')}>State</label>
                <input
                  id={f('state')}
                  aria-label="State"
                  className="tops-input"
                  value={row.state}
                  maxLength={2}
                  placeholder="OD"
                  onChange={(event) => update(row.key, { state: event.target.value.toUpperCase() })}
                />
              </div>
              <div className="tops-field">
                <label htmlFor={f('number')}>Registration no.</label>
                <input
                  id={f('number')}
                  aria-label="Registration no."
                  className="tops-input"
                  value={row.registrationNumber}
                  maxLength={80}
                  onChange={(event) => update(row.key, { registrationNumber: event.target.value })}
                />
              </div>
              <div className="tops-field">
                <label htmlFor={f('from')}>Valid from</label>
                <input
                  id={f('from')}
                  aria-label="Valid from"
                  type="date"
                  className="tops-input"
                  value={row.validFrom}
                  onChange={(event) => update(row.key, { validFrom: event.target.value })}
                />
              </div>
              <div className="tops-field">
                <label htmlFor={f('upto')}>Valid until</label>
                <input
                  id={f('upto')}
                  aria-label="Valid until"
                  type="date"
                  className="tops-input"
                  value={row.validUpto}
                  onChange={(event) => update(row.key, { validUpto: event.target.value })}
                />
              </div>
              <button
                type="button"
                className="tops-btn tops-btn--sm tops-btn--danger"
                aria-label={`Remove registration ${index + 1}`}
                onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
              >
                Remove
              </button>
              <div className="tops-field tops-field--note">
                <label htmlFor={f('note')}>Note (optional)</label>
                <input
                  id={f('note')}
                  aria-label="Note"
                  className="tops-input"
                  value={row.note}
                  maxLength={500}
                  onChange={(event) => update(row.key, { note: event.target.value })}
                />
              </div>
            </fieldset>
          );
        })}
      </div>
      {save.error ? (
        <div style={{ padding: '12px 20px 0' }}>
          <OpsError title="The registrations were not saved" error={save.error} />
        </div>
      ) : null}
      <div className="vcmp-actions">
        <button
          type="button"
          className="tops-btn tops-btn--tinted tops-btn--sm"
          onClick={() => setRows((prev) => [...prev, editableRow()])}
        >
          Add a registration
        </button>
        <span>
          <button type="button" className="tops-btn tops-btn--sm" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="submit"
            className="tops-btn tops-btn--primary tops-btn--sm"
            disabled={save.loading}
          >
            {save.loading ? 'Saving…' : 'Save registrations'}
          </button>
        </span>
      </div>
    </form>
  );
}
