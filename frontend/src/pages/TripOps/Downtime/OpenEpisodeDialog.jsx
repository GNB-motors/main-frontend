import { useId, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import OpsError from '../shared/OpsError';
import { tagRefFor } from '../shared/tagOptions';
import { dateTimeInput, fromDateTimeInput, words } from '../shared/opsFormat';
import { KINDS, STAGES, stageText } from './downtimeModel';
import VehicleSelect from './VehicleSelect';
import '../shared/tripOps.css';
import './downtime.css';

const blank = () => ({
  vehicleId: null,
  startedAt: dateTimeInput(),
  stage: 'BROKEN_ON_ROAD',
  kind: 'BREAKDOWN',
  place: '',
  componentPath: null,
  description: '',
});

/**
 * Open an episode by hand (POST /downtime). Only the truck and the start are
 * needed; the rest can be filled in later. One open episode per truck: if the
 * truck already has one the server says so and nothing new is opened.
 */
export default function OpenEpisodeDialog({ open, onClose, onOpened }) {
  const uid = useId();
  const [form, setForm] = useState(blank);
  const [tags, setTags] = useState([]);
  const save = useOpsMutation(TripOpsService.openEpisode);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const close = () => {
    setForm(blank());
    save.reset();
    onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.vehicleId) return;
    const cause =
      form.componentPath || form.description.trim()
        ? {
            components: form.componentPath ? [tagRefFor(tags, form.componentPath)] : [],
            description: form.description.trim() || null,
          }
        : null;
    try {
      const result = await save.mutate({
        vehicleId: form.vehicleId,
        startedAt: fromDateTimeInput(form.startedAt),
        stage: form.stage,
        kind: form.kind,
        ...(form.place.trim() ? { place: { name: form.place.trim() } } : {}),
        ...(cause ? { cause } : {}),
      });
      setForm(blank());
      onOpened(result?.episode || null);
    } catch {
      // The error is on save.error and shown in the form.
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-semibold">Open a downtime episode</DialogTitle>
          <DialogDescription className="text-[12.5px]">
            Only the truck and when it went down are needed. Fill in the rest as you learn it.
          </DialogDescription>
        </DialogHeader>
        <form className="tops-form dtx-dialog-body" onSubmit={submit}>
          <div className="tops-field tops-field--wide">
            <label htmlFor={`${uid}-vehicle`}>Truck</label>
            <VehicleSelect
              id={`${uid}-vehicle`}
              value={form.vehicleId}
              required
              onChange={(vehicleId) => set({ vehicleId })}
            />
          </div>
          <div className="tops-field">
            <label htmlFor={`${uid}-started`}>Went down at</label>
            <input
              id={`${uid}-started`}
              aria-label="Went down at"
              type="datetime-local"
              className="tops-input"
              value={form.startedAt}
              required
              onChange={(event) => set({ startedAt: event.target.value })}
            />
          </div>
          <div className="tops-field">
            <label htmlFor={`${uid}-stage`}>Where it is now</label>
            <select
              id={`${uid}-stage`}
              className="tops-select"
              value={form.stage}
              onChange={(event) => set({ stage: event.target.value })}
            >
              {STAGES.filter((s) => s !== 'BACK_ON_ROAD').map((stage) => (
                <option key={stage} value={stage}>
                  {stageText(stage)}
                </option>
              ))}
            </select>
          </div>
          <div className="tops-field">
            <label htmlFor={`${uid}-kind`}>Kind</label>
            <select
              id={`${uid}-kind`}
              className="tops-select"
              value={form.kind}
              onChange={(event) => set({ kind: event.target.value })}
            >
              {KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind === 'PLANNED' ? 'Planned service' : words(kind)}
                </option>
              ))}
            </select>
          </div>
          <div className="tops-field">
            <label htmlFor={`${uid}-place`}>Workshop or place (optional)</label>
            <input
              id={`${uid}-place`}
              aria-label="Workshop or place"
              className="tops-input"
              value={form.place}
              maxLength={200}
              onChange={(event) => set({ place: event.target.value })}
            />
          </div>
          <div className="tops-field">
            <label htmlFor={`${uid}-component`}>Component (optional)</label>
            <TagSelect
              id={`${uid}-component`}
              domain="COMPONENT"
              value={form.componentPath}
              onTags={setTags}
              onChange={(componentPath) => set({ componentPath })}
              placeholder="Not known yet"
            />
          </div>
          <div className="tops-field">
            <label htmlFor={`${uid}-description`}>What went wrong (optional)</label>
            <input
              id={`${uid}-description`}
              aria-label="What went wrong"
              className="tops-input"
              value={form.description}
              maxLength={1000}
              onChange={(event) => set({ description: event.target.value })}
            />
          </div>
          {save.error ? (
            <div className="tops-field--wide">
              <OpsError title="The episode was not opened" error={save.error} />
            </div>
          ) : null}
          <div className="tops-form-actions">
            <button type="button" className="tops-btn tops-btn--sm" onClick={close}>
              Cancel
            </button>
            <button
              type="submit"
              className="tops-btn tops-btn--primary tops-btn--sm"
              disabled={save.loading || !form.vehicleId}
            >
              {save.loading ? 'Opening…' : 'Open episode'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
