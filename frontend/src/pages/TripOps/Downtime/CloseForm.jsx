import { useId, useState } from 'react';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsError from '../shared/OpsError';
import { dateTimeInput, fromDateTimeInput } from '../shared/opsFormat';
import { isConflict } from '../shared/opsErrors';

/** Close the episode: the truck is back on the road (POST /downtime/:id/close). */
export default function CloseForm({ episode, onDone }) {
  const uid = useId();
  const [form, setForm] = useState(() => ({ endedAt: dateTimeInput(), note: '' }));
  const save = useOpsMutation(TripOpsService.closeDowntime);

  const submit = async (event) => {
    event.preventDefault();
    try {
      await save.mutate({
        id: episode._id,
        rev: episode.rev,
        endedAt: fromDateTimeInput(form.endedAt),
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
        <label htmlFor={`${uid}-ended`}>Back on the road at</label>
        <input
          id={`${uid}-ended`}
          aria-label="Back on the road at"
          type="datetime-local"
          className="tops-input"
          value={form.endedAt}
          required
          onChange={(event) => setForm((prev) => ({ ...prev, endedAt: event.target.value }))}
        />
      </div>
      <div className="tops-field">
        <label htmlFor={`${uid}-note`}>Note (optional)</label>
        <input
          id={`${uid}-note`}
          aria-label="Note"
          className="tops-input"
          value={form.note}
          maxLength={500}
          onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
        />
      </div>
      {save.error ? (
        <div className="tops-field--wide">
          <OpsError title="The episode was not closed" error={save.error} />
        </div>
      ) : null}
      <div className="tops-form-actions">
        <button
          type="submit"
          className="tops-btn tops-btn--primary tops-btn--sm"
          disabled={save.loading}
        >
          {save.loading ? 'Closing…' : 'Close episode'}
        </button>
      </div>
    </form>
  );
}
