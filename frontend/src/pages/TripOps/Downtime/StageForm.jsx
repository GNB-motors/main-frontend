import { useId, useState } from 'react';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import OpsError from '../shared/OpsError';
import { tagRefFor } from '../shared/tagOptions';
import { dateTimeInput, fromDateTimeInput } from '../shared/opsFormat';
import { isConflict } from '../shared/opsErrors';
import { STAGES, stageText } from './downtimeModel';

/** Move the episode to a stage (POST /downtime/:id/stage). Any stage, any order. */
export default function StageForm({ episode, onDone }) {
  const uid = useId();
  const [form, setForm] = useState(() => ({
    stage: episode.currentStage || 'AT_WORKSHOP',
    at: dateTimeInput(),
    waitPath: null,
    note: '',
  }));
  const [tags, setTags] = useState([]);
  const save = useOpsMutation(TripOpsService.setDowntimeStage);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    try {
      await save.mutate({
        id: episode._id,
        rev: episode.rev,
        stage: form.stage,
        at: fromDateTimeInput(form.at),
        ...(form.stage === 'WAITING' && form.waitPath
          ? { waitReason: tagRefFor(tags, form.waitPath) }
          : {}),
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      });
      onDone();
    } catch (err) {
      if (isConflict(err)) onDone();
    }
  };

  return (
    <form className="tops-form" onSubmit={submit}>
      <div className="tops-field">
        <label htmlFor={`${uid}-stage`}>Stage</label>
        <select
          id={`${uid}-stage`}
          className="tops-select"
          value={form.stage}
          onChange={(event) => set({ stage: event.target.value })}
        >
          {STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {stageText(stage)}
            </option>
          ))}
        </select>
      </div>
      <div className="tops-field">
        <label htmlFor={`${uid}-at`}>When</label>
        <input
          id={`${uid}-at`}
          aria-label="When"
          type="datetime-local"
          className="tops-input"
          value={form.at}
          required
          onChange={(event) => set({ at: event.target.value })}
        />
        <span className="tops-field-hint">Backdate it if it happened earlier.</span>
      </div>
      {form.stage === 'WAITING' ? (
        <div className="tops-field tops-field--wide">
          <label htmlFor={`${uid}-wait`}>Waiting for what?</label>
          <TagSelect
            id={`${uid}-wait`}
            domain="DOWNTIME_WAIT"
            value={form.waitPath}
            onTags={setTags}
            onChange={(path) => set({ waitPath: path })}
            placeholder="Parts, mechanic, approval…"
          />
        </div>
      ) : null}
      <div className="tops-field tops-field--wide">
        <label htmlFor={`${uid}-note`}>Note (optional)</label>
        <input
          id={`${uid}-note`}
          aria-label="Note"
          className="tops-input"
          value={form.note}
          maxLength={500}
          onChange={(event) => set({ note: event.target.value })}
        />
      </div>
      {save.error ? (
        <div className="tops-field--wide">
          <OpsError title="The stage was not saved" error={save.error} />
        </div>
      ) : null}
      <div className="tops-form-actions">
        <button
          type="submit"
          className="tops-btn tops-btn--primary tops-btn--sm"
          disabled={save.loading}
        >
          {save.loading ? 'Saving…' : 'Save stage'}
        </button>
      </div>
    </form>
  );
}
