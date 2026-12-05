import { useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import { tagRefFor } from '../shared/tagOptions';
import { words } from '../shared/opsFormat';
import { conflictCurrent, isConflict, opsErrorMessage } from '../shared/opsErrors';
import { PAID_BY, PAYMENT_MODES, costFormErrors, initialCostForm, toCostPayload } from './costForm';
import '../shared/tripOps.css';
import './tripDetail.css';

/**
 * Add a cost to the trip, or edit one. The truck and the driver come from the
 * trip on the server. A negative amount is saved as a refund only after the
 * user ticks the box; an amount far from usual is a warning from the server,
 * shown after saving, never a refusal.
 */
export default function CostDialog({ tripKey, cost = null, onClose, onSaved }) {
  const [form, setForm] = useState(() => initialCostForm(cost));
  const [tags, setTags] = useState([]);
  const [errors, setErrors] = useState({});
  const saveM = useOpsMutation((body, opts) =>
    cost
      ? TripOpsService.updateTripCost({ tripKey, costId: cost._id, ...body }, opts)
      : TripOpsService.addTripCost({ tripKey, ...body }, opts),
  );
  const set = (field) => (event) =>
    setForm((f) => ({
      ...f,
      [field]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    }));

  async function submit(event) {
    event.preventDefault();
    const found = costFormErrors(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const res = await saveM.mutate(toCostPayload(form, tagRefFor(tags, form.tagPath)));
      for (const warning of res?.warnings || []) toast.warning(String(warning));
      toast.success(cost ? 'Cost saved' : 'Cost added to this trip');
      onSaved();
    } catch (error) {
      const current = conflictCurrent(error);
      if (isConflict(error) && current) {
        setForm((f) => ({ ...f, rev: current.rev }));
        setErrors({
          conflict:
            'Someone else changed this cost first. Your values are kept — save again to keep them.',
        });
        return;
      }
      toast.error(opsErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-xl">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>{cost ? 'Edit cost' : 'Add a cost'}</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            The truck and driver are taken from the trip. The cost also shows in the Khata ledger.
          </DialogDescription>
          <div className="tops-form">
            <div className="tops-field">
              <label htmlFor="tdx-cost-tag">For</label>
              <TagSelect
                id="tdx-cost-tag"
                domain="COST"
                value={form.tagPath}
                onChange={(tagPath) => setForm((f) => ({ ...f, tagPath }))}
                onTags={setTags}
                required
              />
              {errors.tagPath ? <span className="tdx-error-text">{errors.tagPath}</span> : null}
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-cost-amount">Amount (₹)</label>
              <input
                id="tdx-cost-amount"
                aria-label="Amount (₹)"
                className="tops-input"
                inputMode="decimal"
                value={form.amount}
                onChange={set('amount')}
                aria-invalid={Boolean(errors.amount)}
              />
              {errors.amount ? <span className="tdx-error-text">{errors.amount}</span> : null}
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-cost-date">Date</label>
              <input
                id="tdx-cost-date"
                aria-label="Date"
                type="date"
                className="tops-input"
                value={form.expenseDate}
                onChange={set('expenseDate')}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-cost-title">Title (optional)</label>
              <input
                id="tdx-cost-title"
                aria-label="Title (optional)"
                className="tops-input"
                value={form.title}
                onChange={set('title')}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-cost-mode">Paid by</label>
              <select
                id="tdx-cost-mode"
                aria-label="Paid by"
                className="tops-select"
                value={form.paymentMode}
                onChange={set('paymentMode')}
              >
                <option value="">Not set</option>
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode === 'UPI' ? 'UPI' : mode === 'FASTAG' ? 'FASTag' : words(mode)}
                  </option>
                ))}
              </select>
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-cost-paidby">Who paid</label>
              <select
                id="tdx-cost-paidby"
                aria-label="Who paid"
                className="tops-select"
                value={form.paidByKind}
                onChange={set('paidByKind')}
              >
                <option value="">Not set</option>
                {PAID_BY.map((kind) => (
                  <option key={kind} value={kind}>
                    {words(kind)}
                  </option>
                ))}
              </select>
            </div>
            <div className="tops-field tops-field--wide">
              <label htmlFor="tdx-cost-note">Note (optional)</label>
              <input
                id="tdx-cost-note"
                aria-label="Note (optional)"
                className="tops-input"
                value={form.note}
                onChange={set('note')}
              />
            </div>
            <label className="tdx-check-row tops-field--wide" htmlFor="tdx-cost-refund">
              <input
                id="tdx-cost-refund"
                aria-label="This is a refund"
                type="checkbox"
                checked={form.isRefund}
                onChange={set('isRefund')}
              />
              This is a refund (enter it as a negative amount)
            </label>
            {errors.conflict ? (
              <span className="tdx-error-text tops-field--wide">{errors.conflict}</span>
            ) : null}
            <div className="tops-form-actions">
              <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="tops-btn tops-btn--sm tops-btn--primary"
                disabled={saveM.loading}
              >
                {saveM.loading ? 'Saving…' : cost ? 'Save cost' : 'Add cost'}
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
