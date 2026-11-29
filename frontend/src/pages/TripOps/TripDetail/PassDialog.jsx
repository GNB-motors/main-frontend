import { useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import { conflictCurrent, isConflict, opsErrorMessage } from '../shared/opsErrors';
import { QTY_UNITS } from './loadForm';
import {
  PASS_KINDS,
  PASS_STATES,
  initialPassForm,
  passFormErrors,
  toPassPayload,
} from './passForm';
import '../shared/tripOps.css';
import './tripDetail.css';

const TEXT_FIELDS = [
  ['passNumber', 'Pass number'],
  ['holder', 'Holder (lessee / dealer)'],
  ['mineralText', 'Mineral'],
  ['grade', 'Grade'],
  ['vehicleReg', 'Truck on the pass'],
  ['origin', 'From'],
  ['destination', 'To'],
  ['royaltyRef', 'Royalty receipt'],
];

/**
 * Add or edit a transit pass on a load. The server checks it (same truck,
 * same pass on another load, validity) and answers with warnings — never a
 * refusal — which are shown as they come.
 */
export default function PassDialog({ load, pass = null, tripReg, onClose, onSaved }) {
  const [form, setForm] = useState(() => initialPassForm({ pass, tripReg }));
  const [rev, setRev] = useState(load.rev ?? 0);
  const [error, setError] = useState(null);
  const saveM = useOpsMutation((body, opts) =>
    pass
      ? TripOpsService.updatePass({ id: load._id, passId: pass._id, rev, ...body }, opts)
      : TripOpsService.addPass({ id: load._id, ...body }, opts),
  );
  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    const found = passFormErrors(form);
    if (found.net) {
      setError(found.net);
      return;
    }
    try {
      const res = await saveM.mutate(toPassPayload(form));
      for (const warning of res?.warnings || []) toast.warning(String(warning));
      toast.success(pass ? 'Pass saved' : 'Pass added');
      onSaved();
    } catch (err) {
      const current = conflictCurrent(err);
      if (isConflict(err) && current) {
        setRev(current.rev);
        setError(
          'Someone else changed this load first. Your values are kept — save again to keep them.',
        );
        return;
      }
      toast.error(opsErrorMessage(err));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-2xl">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>{pass ? 'Edit transit pass' : 'Add a transit pass'}</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            The mine gives the pass to the driver. Type what is on it; anything blank can be added
            later.
          </DialogDescription>
          <div className="tops-form">
            <div className="tops-field">
              <label htmlFor="tdx-pass-kind">Kind</label>
              <select
                id="tdx-pass-kind"
                aria-label="Kind"
                className="tops-select"
                value={form.kind}
                onChange={set('kind')}
              >
                {PASS_KINDS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-pass-state">State</label>
              <select
                id="tdx-pass-state"
                aria-label="State"
                className="tops-select"
                value={form.state}
                onChange={set('state')}
              >
                <option value="">Not set</option>
                {PASS_STATES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {TEXT_FIELDS.map(([field, label]) => (
              <div className="tops-field" key={field}>
                <label htmlFor={`tdx-pass-${field}`}>{label}</label>
                <input
                  id={`tdx-pass-${field}`}
                  aria-label={label}
                  className="tops-input"
                  value={form[field]}
                  onChange={set(field)}
                />
              </div>
            ))}
            <div className="tops-field">
              <label htmlFor="tdx-pass-net">Net quantity</label>
              <div className="tdx-inline">
                <input
                  id="tdx-pass-net"
                  aria-label="Net quantity"
                  className="tops-input"
                  inputMode="decimal"
                  value={form.net}
                  onChange={set('net')}
                />
                <select
                  aria-label="Unit"
                  className="tops-select"
                  value={form.unit}
                  onChange={set('unit')}
                >
                  {QTY_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-pass-issued">Issued</label>
              <input
                id="tdx-pass-issued"
                aria-label="Issued"
                type="datetime-local"
                className="tops-input"
                value={form.issuedAt}
                onChange={set('issuedAt')}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-pass-valid">Valid until</label>
              <input
                id="tdx-pass-valid"
                aria-label="Valid until"
                type="datetime-local"
                className="tops-input"
                value={form.validUpto}
                onChange={set('validUpto')}
              />
            </div>
            {error ? <span className="tdx-error-text tops-field--wide">{error}</span> : null}
            <div className="tops-form-actions">
              <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="tops-btn tops-btn--sm tops-btn--primary"
                disabled={saveM.loading}
              >
                {saveM.loading ? 'Saving…' : pass ? 'Save pass' : 'Add pass'}
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
