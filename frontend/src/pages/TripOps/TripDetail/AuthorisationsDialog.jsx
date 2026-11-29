import { useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import { conflictCurrent, isConflict, opsErrorMessage } from '../shared/opsErrors';
import AuthorisationRow from './AuthorisationRow';
import { authRowErrors, authRows, newAuthRow, toAuthPayload } from './authForm';
import '../shared/tripOps.css';
import './tripDetail.css';

/** Edit the truck's authorisations on a load (PUT /loads/:id/authorisation). */
export default function AuthorisationsDialog({ load, onClose, onSaved }) {
  const [rows, setRows] = useState(() => authRows(load.authorisations || []));
  const [rev, setRev] = useState(load.rev ?? 0);
  const [invalid, setInvalid] = useState([]);
  const [note, setNote] = useState(null);
  const saveM = useOpsMutation(TripOpsService.saveAuthorisation);
  const change = (key, field, value) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const remove = (key) => setRows((list) => list.filter((r) => r.key !== key));

  async function submit(event) {
    event.preventDefault();
    const bad = authRowErrors(rows);
    setInvalid(bad);
    if (bad.length) return;
    try {
      await saveM.mutate({ id: load._id, rev, authorisations: toAuthPayload(rows) });
      toast.success('Authorisations saved');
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
      <DialogContent className="max-w-3xl">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>Truck authorisations</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            Only authorised trucks are let into the seller’s site. A truck can hold two at once.
          </DialogDescription>
          {rows.map((row, index) => (
            <AuthorisationRow
              key={row.key}
              row={row}
              index={index}
              invalid={invalid.includes(row.key)}
              onChange={change}
              onRemove={remove}
            />
          ))}
          <div>
            <button
              type="button"
              className="tops-btn tops-btn--sm tops-btn--tinted"
              onClick={() => setRows((l) => [...l, newAuthRow()])}
            >
              Add an authorisation
            </button>
          </div>
          {note ? <span className="tdx-error-text">{note}</span> : null}
          <div className="tops-form-actions">
            <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="tops-btn tops-btn--sm tops-btn--primary"
              disabled={saveM.loading}
            >
              {saveM.loading ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
