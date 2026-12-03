import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import EntityPicker from '@/components/Erp/EntityPicker';
import { useApi } from '../../../hooks/useApi';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import PaperChecklist from './PaperChecklist';
import { STATES, packForm, packsBody } from './setupModel';
import './tripOpsSetup.css';

/**
 * Edit or add a document pack (handoff row 31). Saving a default pack makes it
 * the org's own. A pack is a checklist, never a block on a load.
 */
export default function DocumentPackDialog({ packs, editing, onClose, onSaved }) {
  const [form, setForm] = useState(() => packForm(editing));
  const ids = { name: useId(), material: useId(), state: useId(), payer: useId() };
  const docKinds = useApi((signal) => TripOpsService.listTags({ domain: 'DOC_KIND' }, signal), [], {
    scopeKey: 'tags:DOC_KIND',
    cacheKey: 'ops-tags:DOC_KIND',
    cacheMs: 60000,
  });
  const save = useOpsMutation((body, opts) => TripOpsService.saveDocumentPacks(body, opts));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    try {
      await save.mutate(packsBody(packs, editing, form));
      toast.success('Document pack saved');
      onSaved();
    } catch {
      // Shown in the dialog (save.error); the ticks stay as they were.
    }
  };

  const tags = docKinds.data?.tags || [];
  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : null)}>
      <DialogContent className="tsx-dialog">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit document pack' : 'New document pack'}</DialogTitle>
          <DialogDescription>
            Which papers this kind of load needs before the truck leaves the site, and at delivery.
            A missing paper is a warning on the load, never a block.
          </DialogDescription>
        </DialogHeader>
        <form className="tops-form" onSubmit={submit}>
          <div className="tops-field tops-field--wide">
            <label htmlFor={ids.name}>Name</label>
            <input
              id={ids.name}
              aria-label="Pack name"
              className="tops-input"
              value={form.name}
              maxLength={120}
              onChange={(event) => set({ name: event.target.value })}
            />
          </div>
          <div className="tops-field">
            <label htmlFor={ids.material}>Material family</label>
            <TagSelect
              id={ids.material}
              domain="MATERIAL"
              value={form.materialPath}
              placeholder="Any material"
              onChange={(path) => set({ materialPath: path || '' })}
            />
          </div>
          <div className="tops-field">
            <label htmlFor={ids.state}>Loading state</label>
            <select
              id={ids.state}
              className="tops-select"
              value={form.state}
              onChange={(event) => set({ state: event.target.value })}
            >
              <option value="">Any state</option>
              {STATES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="tops-field tops-field--wide">
            <label htmlFor={ids.payer}>Freight payer (optional)</label>
            <div id={ids.payer} className="tops-picker">
              <EntityPicker
                type="PARTY"
                value={form.partyId}
                onChange={(partyId) => set({ partyId })}
              />
            </div>
          </div>
          {docKinds.loading && !docKinds.data ? (
            <div className="tops-field--wide">
              <OpsSkeleton rows={3} />
            </div>
          ) : docKinds.error ? (
            <div className="tops-field--wide">
              <OpsError
                title="Document kinds could not load"
                error={docKinds.error}
                onRetry={docKinds.refetch}
              />
            </div>
          ) : (
            <>
              <PaperChecklist
                label="Before gate-out"
                tags={tags}
                value={form.beforeGateOut}
                onChange={(beforeGateOut) => set({ beforeGateOut })}
              />
              <PaperChecklist
                label="At delivery"
                tags={tags}
                value={form.atDelivery}
                onChange={(atDelivery) => set({ atDelivery })}
              />
            </>
          )}
          {save.error ? (
            <div className="tops-field--wide">
              <OpsError title="Could not save the pack" error={save.error} />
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
              {save.loading ? 'Saving…' : 'Save pack'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
