import { useId, useState } from 'react';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsError from '../shared/OpsError';
import { fromDateTimeInput } from '../shared/opsFormat';
import { isConflict } from '../shared/opsErrors';

/**
 * Record the workshop's promised ready time (POST /downtime/:id/promise).
 * Every new date is kept; the board counts how often the promise moved.
 */
export default function PromiseForm({ episode, onDone }) {
  const uid = useId();
  const [form, setForm] = useState({ expectedReadyAt: '', promisedBy: '', note: '' });
  const save = useOpsMutation(TripOpsService.addDowntimePromise);
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    try {
      await save.mutate({
        id: episode._id,
        rev: episode.rev,
        expectedReadyAt: fromDateTimeInput(form.expectedReadyAt),
        ...(form.promisedBy.trim() ? { promisedBy: form.promisedBy.trim() } : {}),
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
        <label htmlFor={`${uid}-ready`}>Promised ready at</label>
        <input
          id={`${uid}-ready`}
          aria-label="Promised ready at"
          type="datetime-local"
          className="tops-input"
          value={form.expectedReadyAt}
          required
          onChange={(event) => set({ expectedReadyAt: event.target.value })}
        />
      </div>
      <div className="tops-field">
        <label htmlFor={`${uid}-by`}>Promised by (optional)</label>
        <input
          id={`${uid}-by`}
          aria-label="Promised by"
          className="tops-input"
          value={form.promisedBy}
          maxLength={120}
          placeholder="Workshop or person"
          onChange={(event) => set({ promisedBy: event.target.value })}
        />
      </div>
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
          <OpsError title="The promise was not saved" error={save.error} />
        </div>
      ) : null}
      <div className="tops-form-actions">
        <button
          type="submit"
          className="tops-btn tops-btn--primary tops-btn--sm"
          disabled={save.loading}
        >
          {save.loading ? 'Saving…' : 'Save promise'}
        </button>
      </div>
    </form>
  );
}
