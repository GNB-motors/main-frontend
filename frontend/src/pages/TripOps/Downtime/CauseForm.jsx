import { useId, useState } from 'react';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import OpsError from '../shared/OpsError';
import OpsPill from '../shared/OpsPill';
import { tagRefFor } from '../shared/tagOptions';
import { tagText } from '../shared/opsFormat';
import { isConflict } from '../shared/opsErrors';

/** Set the cause: one or more components and a description (PATCH /downtime/:id/cause). */
export default function CauseForm({ episode, onDone }) {
  const uid = useId();
  const [form, setForm] = useState(() => ({
    paths: (episode.cause?.components || []).map((c) => c.path).filter(Boolean),
    description: episode.cause?.description || '',
  }));
  const [tags, setTags] = useState([]);
  const save = useOpsMutation(TripOpsService.setDowntimeCause);

  const add = (path) => {
    if (!path) return;
    setForm((prev) =>
      prev.paths.includes(path) ? prev : { ...prev, paths: [...prev.paths, path] },
    );
  };
  const remove = (path) =>
    setForm((prev) => ({ ...prev, paths: prev.paths.filter((p) => p !== path) }));

  const submit = async (event) => {
    event.preventDefault();
    try {
      await save.mutate({
        id: episode._id,
        rev: episode.rev,
        components: form.paths.map((path) => tagRefFor(tags, path)),
        description: form.description.trim() || null,
      });
      onDone();
    } catch (err) {
      if (isConflict(err)) onDone();
    }
  };

  const labelOf = (path) => tags.find((t) => t.path === path)?.label || tagText({ path });

  return (
    <form className="tops-form" onSubmit={submit}>
      <div className="tops-field tops-field--wide">
        <label htmlFor={`${uid}-component`}>Component</label>
        <TagSelect
          id={`${uid}-component`}
          domain="COMPONENT"
          value={null}
          onTags={setTags}
          onChange={add}
          placeholder="Add a component…"
        />
        {form.paths.length ? (
          <div className="dtx-chips" aria-label="Components chosen">
            {form.paths.map((path) => (
              <OpsPill key={path} tone="info" small>
                {labelOf(path)}
                <button
                  type="button"
                  className="dtx-chip-remove"
                  aria-label={`Remove ${labelOf(path)}`}
                  onClick={() => remove(path)}
                >
                  ×
                </button>
              </OpsPill>
            ))}
          </div>
        ) : (
          <span className="tops-field-hint">None chosen yet.</span>
        )}
      </div>
      <div className="tops-field tops-field--wide">
        <label htmlFor={`${uid}-description`}>What went wrong (optional)</label>
        <textarea
          id={`${uid}-description`}
          aria-label="What went wrong"
          className="tops-textarea"
          value={form.description}
          maxLength={1000}
          onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
        />
      </div>
      {save.error ? (
        <div className="tops-field--wide">
          <OpsError title="The cause was not saved" error={save.error} />
        </div>
      ) : null}
      <div className="tops-form-actions">
        <button
          type="submit"
          className="tops-btn tops-btn--primary tops-btn--sm"
          disabled={save.loading}
        >
          {save.loading ? 'Saving…' : 'Save cause'}
        </button>
      </div>
    </form>
  );
}
