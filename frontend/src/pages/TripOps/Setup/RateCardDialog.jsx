import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import EntityPicker from '@/components/Erp/EntityPicker';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import OpsError from '../shared/OpsError';
import { tagRefFor } from '../shared/tagOptions';
import { dateInput } from '../shared/opsFormat';
import RouteSelect from './RouteSelect';
import { BILL_ON, RATE_UNITS, emptyRateForm, rateFormBody, rateFormErrors } from './setupModel';
import './tripOpsSetup.css';

/** A new rate card (handoff row 13). The freight payer is an ERP party. */
export default function RateCardDialog({ onClose, onSaved }) {
  const [form, setForm] = useState(() => emptyRateForm(dateInput()));
  const [materialTags, setMaterialTags] = useState([]);
  const [tried, setTried] = useState(false);
  const save = useOpsMutation((body, opts) => TripOpsService.createRateCard(body, opts));
  const ids = {
    payer: useId(),
    material: useId(),
    materialTag: useId(),
    route: useId(),
    rate: useId(),
    unit: useId(),
    billOn: useId(),
    from: useId(),
  };
  const errors = tried ? rateFormErrors(form) : {};
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(rateFormErrors(form)).length) return;
    try {
      await save.mutate(rateFormBody(form, tagRefFor(materialTags, form.materialPath)));
      toast.success('Rate card saved');
      onSaved();
    } catch {
      // The error is shown in the dialog (save.error); the form keeps what was typed.
    }
  };

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : null)}>
      <DialogContent className="tsx-dialog">
        <DialogHeader>
          <DialogTitle>New rate card</DialogTitle>
          <DialogDescription>
            The rate a freight payer pays us, from a date. Leave material or lane blank for “any”.
          </DialogDescription>
        </DialogHeader>
        <form className="tops-form" onSubmit={submit} noValidate>
          <div className="tops-field tops-field--wide">
            <label htmlFor={ids.payer}>Freight payer</label>
            <div id={ids.payer} className="tops-picker">
              <EntityPicker
                type="PARTY"
                value={form.partyId}
                onChange={(partyId) => set({ partyId })}
                required
              />
            </div>
            {errors.partyId ? <span className="tsx-error">{errors.partyId}</span> : null}
            <span className="tops-field-hint">
              Freight payers are ERP parties. Not listed? Add it in{' '}
              <Link className="tops-link" to="/erp/parties">
                Parties
              </Link>
              .
            </span>
          </div>
          <div className="tops-field">
            <label htmlFor={ids.materialTag}>Material</label>
            <TagSelect
              id={ids.materialTag}
              domain="MATERIAL"
              value={form.materialPath}
              placeholder="Any material"
              onTags={setMaterialTags}
              onChange={(path) => set({ materialPath: path || '' })}
            />
          </div>
          <div className="tops-field">
            <label htmlFor={ids.material}>Material as written (optional)</label>
            <input
              id={ids.material}
              aria-label="Material as written"
              className="tops-input"
              value={form.material}
              maxLength={60}
              placeholder="e.g. OPC 53"
              onChange={(event) => set({ material: event.target.value })}
            />
          </div>
          <div className="tops-field tops-field--wide">
            <label htmlFor={ids.route}>Lane (optional)</label>
            <RouteSelect
              id={ids.route}
              value={form.routeId}
              onChange={(routeId) => set({ routeId })}
            />
          </div>
          <div className="tops-field">
            <label htmlFor={ids.rate}>Rate (₹)</label>
            <input
              id={ids.rate}
              aria-label="Rate in rupees"
              className="tops-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.rate}
              onChange={(event) => set({ rate: event.target.value })}
            />
            {errors.rate ? <span className="tsx-error">{errors.rate}</span> : null}
          </div>
          <div className="tops-field">
            <label htmlFor={ids.unit}>Unit</label>
            <select
              id={ids.unit}
              className="tops-select"
              value={form.unit}
              onChange={(event) => set({ unit: event.target.value })}
            >
              {RATE_UNITS.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.label}
                </option>
              ))}
            </select>
          </div>
          <div className="tops-field">
            <label htmlFor={ids.billOn}>Bill on</label>
            <select
              id={ids.billOn}
              className="tops-select"
              value={form.billOn}
              onChange={(event) => set({ billOn: event.target.value })}
            >
              <option value="">Loaded quantity (default)</option>
              {BILL_ON.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="tops-field">
            <label htmlFor={ids.from}>In force from</label>
            <input
              id={ids.from}
              aria-label="In force from"
              className="tops-input"
              type="date"
              value={form.effectiveFrom}
              onChange={(event) => set({ effectiveFrom: event.target.value })}
            />
            {errors.effectiveFrom ? (
              <span className="tsx-error">{errors.effectiveFrom}</span>
            ) : null}
          </div>
          {save.error ? (
            <div className="tops-field--wide">
              <OpsError title="Could not save the rate card" error={save.error} />
            </div>
          ) : null}
          <div className="tops-form-actions">
            <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="tops-btn tops-btn--primary tops-btn--sm"
              disabled={save.loading}
            >
              {save.loading ? 'Saving…' : 'Save rate card'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
