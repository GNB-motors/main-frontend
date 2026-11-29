import { useReducer, useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import { conflictCurrent, isConflict, opsErrorMessage } from '../shared/opsErrors';
import {
  FREIGHT_TERMS,
  LR_TERMS,
  PARTY_ROLES,
  initialPartiesForm,
  partiesFormErrors,
  partiesFormReducer,
  toPartiesPayload,
} from './partiesForm';
import '../shared/tripOps.css';
import './tripDetail.css';

/** Edit who is who on a load (PUT /loads/:id/parties). Every field is optional. */
export default function PartiesDialog({ load, onClose, onSaved }) {
  const [form, dispatch] = useReducer(partiesFormReducer, load.parties || {}, initialPartiesForm);
  const [rev, setRev] = useState(load.rev ?? 0);
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState(null);
  const saveM = useOpsMutation(TripOpsService.saveParties);

  async function submit(event) {
    event.preventDefault();
    const found = partiesFormErrors(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await saveM.mutate({ id: load._id, rev, parties: toPartiesPayload(form, load.parties) });
      toast.success('Parties saved');
      onSaved();
    } catch (error) {
      const current = conflictCurrent(error);
      if (isConflict(error) && current) {
        setRev(current.rev);
        setNote(
          'Someone else changed this load first. Your values are kept — save again to keep them.',
        );
        return;
      }
      toast.error(opsErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-2xl">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>Parties on this load</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            Either the seller or the buyer can hire us. The freight payer is who pays us; their rate
            card applies.
          </DialogDescription>
          <div className="tops-form">
            {PARTY_ROLES.map(([role, label]) => (
              <div className="tops-field" key={role}>
                <label htmlFor={`tdx-party-${role}`}>{label}</label>
                <input
                  id={`tdx-party-${role}`}
                  aria-label={label}
                  className="tops-input"
                  placeholder="Name"
                  value={form[role].name}
                  onChange={(event) =>
                    dispatch({ type: 'party', role, field: 'name', value: event.target.value })
                  }
                />
                <input
                  aria-label={`${label} GSTIN`}
                  className="tops-input"
                  placeholder="GSTIN (optional)"
                  value={form[role].gstin}
                  onChange={(event) =>
                    dispatch({ type: 'party', role, field: 'gstin', value: event.target.value })
                  }
                />
                {errors[role] ? <span className="tdx-error-text">{errors[role]}</span> : null}
              </div>
            ))}
            <div className="tops-field">
              <label htmlFor="tdx-party-owner">Truck owner</label>
              <select
                id="tdx-party-owner"
                aria-label="Truck owner"
                className="tops-select"
                value={form.truckOwnerKind}
                onChange={(event) =>
                  dispatch({ type: 'set', field: 'truckOwnerKind', value: event.target.value })
                }
              >
                <option value="">Not set</option>
                <option value="OWN">Our truck</option>
                <option value="HIRED">Hired market truck</option>
              </select>
              {form.truckOwnerKind === 'HIRED' ? (
                <input
                  aria-label="Truck owner name"
                  className="tops-input"
                  placeholder="Owner's name"
                  value={form.truckOwnerName}
                  onChange={(event) =>
                    dispatch({ type: 'set', field: 'truckOwnerName', value: event.target.value })
                  }
                />
              ) : null}
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-party-terms">Freight terms</label>
              <select
                id="tdx-party-terms"
                aria-label="Freight terms"
                className="tops-select"
                value={form.freightTerms}
                onChange={(event) =>
                  dispatch({ type: 'set', field: 'freightTerms', value: event.target.value })
                }
              >
                <option value="">Not set</option>
                {FREIGHT_TERMS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-party-lr">LR terms</label>
              <select
                id="tdx-party-lr"
                aria-label="LR terms"
                className="tops-select"
                value={form.lrTerms}
                onChange={(event) =>
                  dispatch({ type: 'set', field: 'lrTerms', value: event.target.value })
                }
              >
                <option value="">Not set</option>
                {LR_TERMS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {note ? <span className="tdx-error-text tops-field--wide">{note}</span> : null}
            <div className="tops-form-actions">
              <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="tops-btn tops-btn--sm tops-btn--primary"
                disabled={saveM.loading}
              >
                {saveM.loading ? 'Saving…' : 'Save parties'}
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
