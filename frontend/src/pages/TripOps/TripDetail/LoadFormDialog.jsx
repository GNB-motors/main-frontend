import { useReducer, useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useApi } from '../../../hooks/useApi';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import OpsNote from '../shared/OpsNote';
import { conflictCurrent, isConflict, opsErrorMessage } from '../shared/opsErrors';
import { dateInput, words } from '../shared/opsFormat';
import TripDetailService from './TripDetailService';
import {
  QTY_SOURCES,
  QTY_UNITS,
  RATE_UNITS,
  initialLoadForm,
  loadFormErrors,
  loadFormReducer,
  toLoadPayload,
} from './loadForm';
import { rateUnitWords, resolvedText } from './loadText';
import '../shared/tripOps.css';
import './tripDetail.css';

/**
 * Add a load to the trip, or edit one. Only the truck is needed; the rate the
 * freight payer's rate card gives is shown before saving, and the user can
 * type a rate instead. An edit on top of someone else's newer edit is a 409:
 * the form keeps what the user typed, takes the server's version number, and
 * says so, so saving again is a choice.
 */
export default function LoadFormDialog({ trip, tripKey, load = null, onClose, onSaved }) {
  const [form, dispatch] = useReducer(loadFormReducer, { trip, load }, initialLoadForm);
  const [errors, setErrors] = useState({});
  const [conflict, setConflict] = useState(null);
  const set = (field) => (event) => dispatch({ type: 'set', field, value: event.target.value });

  const parties = useApi((signal) => TripDetailService.listParties({ limit: 200 }, signal), [], {
    scopeKey: 'ops-parties',
    cacheKey: 'ops-parties',
    cacheMs: 300000,
  });
  const partyList = parties.error ? [] : parties.data || [];
  const material = form.materialText.trim() || undefined;
  const resolve = useApi(
    (signal) =>
      TripOpsService.resolveRate(
        {
          partyId: form.payerPartyId,
          material,
          materialTag: form.materialPath || undefined,
          on: dateInput(),
        },
        signal,
      ),
    [form.payerPartyId, material, form.materialPath],
    {
      enabled: Boolean(form.payerPartyId) && form.rateMode === 'CARD',
      scopeKey: `ops-rate:${form.payerPartyId}:${material}:${form.materialPath}`,
    },
  );
  const resolved = resolve.data;

  const saveM = useOpsMutation((body, opts) =>
    load
      ? TripOpsService.updateLoad({ id: load._id, ...body }, opts)
      : TripOpsService.createLoad(body, opts),
  );

  async function submit(event) {
    event.preventDefault();
    const found = loadFormErrors(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const res = await saveM.mutate(toLoadPayload(form, { tripKey, resolved }));
      for (const warning of res?.warnings || []) toast.info(String(warning));
      toast.success(load ? 'Load saved' : 'Load added to this trip');
      onSaved();
    } catch (error) {
      const current = conflictCurrent(error);
      if (isConflict(error) && current) {
        dispatch({ type: 'rev', value: current.rev });
        setConflict(current);
        return;
      }
      toast.error(opsErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-2xl">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>{load ? 'Edit load' : 'Add a load'}</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            Only the truck is needed now. Papers, quantities and the rate can follow at any time.
          </DialogDescription>
          {conflict ? (
            <OpsNote tone="warn">
              Someone else changed this load first. Their version: loaded{' '}
              <b>{conflict.loaded?.qty ?? '—'}</b>, rate <b>{conflict.rate?.amount ?? '—'}</b>. Your
              values are still in the form — save again to keep yours.
            </OpsNote>
          ) : null}
          <div className="tops-form">
            <div className="tops-field">
              <label htmlFor="tdx-load-truck">Truck</label>
              <input
                id="tdx-load-truck"
                aria-label="Truck"
                className="tops-input"
                value={form.vehicleReg}
                onChange={set('vehicleReg')}
                aria-invalid={Boolean(errors.vehicleReg)}
              />
              <span className="tops-field-hint">
                A fleet truck or any registration — hired trucks are fine.
              </span>
              {errors.vehicleReg ? (
                <span className="tdx-error-text">{errors.vehicleReg}</span>
              ) : null}
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-load-material">Material</label>
              <input
                id="tdx-load-material"
                aria-label="Material"
                className="tops-input"
                value={form.materialText}
                onChange={set('materialText')}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-load-material-type">Material type</label>
              <TagSelect
                id="tdx-load-material-type"
                domain="MATERIAL"
                value={form.materialPath}
                onChange={(value) => dispatch({ type: 'set', field: 'materialPath', value })}
                placeholder="Not set"
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-load-from">From</label>
              <input
                id="tdx-load-from"
                aria-label="From"
                className="tops-input"
                value={form.origin}
                onChange={set('origin')}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-load-to">To</label>
              <input
                id="tdx-load-to"
                aria-label="To"
                className="tops-input"
                value={form.destination}
                onChange={set('destination')}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-load-qty">Loaded quantity</label>
              <div className="tdx-inline">
                <input
                  id="tdx-load-qty"
                  aria-label="Loaded quantity"
                  className="tops-input"
                  inputMode="decimal"
                  value={form.loadedQty}
                  onChange={set('loadedQty')}
                  aria-invalid={Boolean(errors.loadedQty)}
                />
                <select
                  aria-label="Unit"
                  className="tops-select"
                  value={form.loadedUnit}
                  onChange={set('loadedUnit')}
                >
                  {QTY_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
              {errors.loadedQty ? <span className="tdx-error-text">{errors.loadedQty}</span> : null}
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-load-source">Quantity from</label>
              <select
                id="tdx-load-source"
                aria-label="Quantity from"
                className="tops-select"
                value={form.loadedSource}
                onChange={set('loadedSource')}
              >
                {QTY_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {words(source)}
                  </option>
                ))}
              </select>
            </div>
            {partyList.length ? (
              <div className="tops-field">
                <label htmlFor="tdx-load-payer-party">Freight payer in Masters</label>
                <select
                  id="tdx-load-payer-party"
                  aria-label="Freight payer in Masters"
                  className="tops-select"
                  value={form.payerPartyId}
                  onChange={(event) => {
                    const party = partyList.find((p) => p._id === event.target.value);
                    dispatch({ type: 'set', field: 'payerPartyId', value: event.target.value });
                    if (party)
                      dispatch({ type: 'set', field: 'payerName', value: party.name || '' });
                  }}
                >
                  <option value="">Not a party in Masters</option>
                  {partyList.map((party) => (
                    <option key={party._id} value={party._id}>
                      {party.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="tops-field">
              <label htmlFor="tdx-load-payer">Freight payer name</label>
              <input
                id="tdx-load-payer"
                aria-label="Freight payer name"
                className="tops-input"
                placeholder="Who pays the freight"
                value={form.payerName}
                onChange={set('payerName')}
              />
            </div>
            <div className="tops-field tops-field--wide">
              <span className="tops-field-hint">Rate</span>
              <div className="tops-segment" role="group" aria-label="Rate">
                <button
                  type="button"
                  aria-pressed={form.rateMode === 'CARD'}
                  onClick={() => dispatch({ type: 'set', field: 'rateMode', value: 'CARD' })}
                >
                  From the rate card
                </button>
                <button
                  type="button"
                  aria-pressed={form.rateMode === 'MANUAL'}
                  onClick={() => dispatch({ type: 'set', field: 'rateMode', value: 'MANUAL' })}
                >
                  Enter a rate
                </button>
              </div>
            </div>
            {form.rateMode === 'CARD' ? (
              <div className="tops-field tops-field--wide">
                <OpsNote>
                  {!form.payerPartyId
                    ? 'Pick the freight payer from Masters to see the rate that will apply.'
                    : resolve.loading
                      ? 'Looking up the rate…'
                      : resolve.error
                        ? `The rate could not be looked up: ${opsErrorMessage(resolve.error)}`
                        : resolved?.found
                          ? `Rate that will apply: ${resolvedText(resolved)}.`
                          : 'No rate card for this payer and material yet. Enter a rate, or add a card under Setup › Rate Cards.'}
                </OpsNote>
              </div>
            ) : (
              <>
                <div className="tops-field">
                  <label htmlFor="tdx-load-rate">Rate (₹)</label>
                  <input
                    id="tdx-load-rate"
                    aria-label="Rate (₹)"
                    className="tops-input"
                    inputMode="decimal"
                    value={form.rateAmount}
                    onChange={set('rateAmount')}
                    aria-invalid={Boolean(errors.rateAmount)}
                  />
                  {errors.rateAmount ? (
                    <span className="tdx-error-text">{errors.rateAmount}</span>
                  ) : null}
                </div>
                <div className="tops-field">
                  <label htmlFor="tdx-load-rate-unit">Per</label>
                  <select
                    id="tdx-load-rate-unit"
                    aria-label="Per"
                    className="tops-select"
                    value={form.rateUnit}
                    onChange={set('rateUnit')}
                  >
                    {RATE_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {rateUnitWords(unit)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="tops-field tops-field--wide">
                  <label htmlFor="tdx-load-rate-note">Why this rate (optional)</label>
                  <input
                    id="tdx-load-rate-note"
                    aria-label="Why this rate (optional)"
                    className="tops-input"
                    value={form.rateNote}
                    onChange={set('rateNote')}
                  />
                </div>
              </>
            )}
            <div className="tops-form-actions">
              <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="tops-btn tops-btn--sm tops-btn--primary"
                disabled={saveM.loading}
              >
                {saveM.loading ? 'Saving…' : load ? 'Save load' : 'Add load'}
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
