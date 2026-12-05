import { useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import { conflictCurrent, isConflict, opsErrorMessage } from '../shared/opsErrors';
import { dateTimeInput, fromDateTimeInput } from '../shared/opsFormat';
import { QTY_UNITS } from './loadForm';
import '../shared/tripOps.css';
import './tripDetail.css';

/** Record or correct the proof of delivery: when it came, how much was delivered. */
export default function PodDialog({ load, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    receivedAt: dateTimeInput(load.pod?.receivedAt || new Date()),
    deliveredQty: load.pod?.deliveredQty ?? load.delivered?.qty ?? '',
    unit: load.pod?.unit || load.delivered?.unit || load.loaded?.unit || 'MT',
    note: load.pod?.note || '',
    rev: load.rev ?? 0,
  }));
  const [error, setError] = useState(null);
  const saveM = useOpsMutation(TripOpsService.savePod);
  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    const qty = form.deliveredQty === '' ? null : Number(form.deliveredQty);
    if (qty != null && !Number.isFinite(qty)) {
      setError('Delivered quantity must be a number.');
      return;
    }
    try {
      await saveM.mutate({
        id: load._id,
        rev: form.rev,
        receivedAt: fromDateTimeInput(form.receivedAt),
        deliveredQty: qty,
        unit: form.unit,
        note: form.note.trim() || null,
      });
      toast.success('Proof of delivery saved');
      onSaved();
    } catch (err) {
      const current = conflictCurrent(err);
      if (isConflict(err) && current) {
        setForm((f) => ({ ...f, rev: current.rev }));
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
      <DialogContent className="max-w-lg">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>Proof of delivery</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            Delivered quantity sets the shortage or gain against what was loaded.
          </DialogDescription>
          <div className="tops-form">
            <div className="tops-field">
              <label htmlFor="tdx-pod-at">Received</label>
              <input
                id="tdx-pod-at"
                aria-label="Received"
                type="datetime-local"
                className="tops-input"
                value={form.receivedAt}
                onChange={set('receivedAt')}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-pod-qty">Delivered quantity</label>
              <div className="tdx-inline">
                <input
                  id="tdx-pod-qty"
                  aria-label="Delivered quantity"
                  className="tops-input"
                  inputMode="decimal"
                  value={form.deliveredQty}
                  onChange={set('deliveredQty')}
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
            <div className="tops-field tops-field--wide">
              <label htmlFor="tdx-pod-note">Note (optional)</label>
              <input
                id="tdx-pod-note"
                aria-label="Note (optional)"
                className="tops-input"
                value={form.note}
                onChange={set('note')}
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
                {saveM.loading ? 'Saving…' : 'Save POD'}
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
