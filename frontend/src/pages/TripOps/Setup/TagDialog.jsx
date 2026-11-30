import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsError from '../shared/OpsError';
import './tripOpsSetup.css';

/**
 * Add a tag (`{ kind: 'add', domain, parent }`) or rename one
 * (`{ kind: 'rename', tag }`). A system tag's new name applies to this org only.
 */
export default function TagDialog({ mode, onClose, onSaved }) {
  const isRename = mode.kind === 'rename';
  const [label, setLabel] = useState(isRename ? mode.tag.label : '');
  const inputId = useId();
  const save = useOpsMutation((body, opts) =>
    isRename ? TripOpsService.updateTag(body, opts) : TripOpsService.createTag(body, opts),
  );

  const submit = async (event) => {
    event.preventDefault();
    const clean = label.trim();
    if (!clean) return;
    try {
      const result = await save.mutate(
        isRename
          ? {
              id: mode.tag._id,
              label: clean,
              ...(mode.tag.system ? {} : { rev: mode.tag.rev ?? 0 }),
            }
          : {
              domain: mode.domain,
              label: clean,
              ...(mode.parent ? { parentId: mode.parent._id } : {}),
            },
      );
      toast.success(
        isRename
          ? 'Tag renamed'
          : result?.alreadyExisted
            ? 'That tag already existed — it is shown again'
            : 'Tag added',
      );
      onSaved();
    } catch {
      // Shown in the dialog (save.error).
    }
  };

  const title = isRename
    ? 'Rename tag'
    : mode.parent
      ? `Add a sub-tag under ${mode.parent.label}`
      : 'Add a tag';
  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : null)}>
      <DialogContent className="tsx-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {isRename && mode.tag.system
              ? 'This is a system tag: the new name applies to your organisation only.'
              : 'Tags slice costs, repairs and papers the same way everywhere.'}
          </DialogDescription>
        </DialogHeader>
        <form className="tops-form" onSubmit={submit}>
          <div className="tops-field tops-field--wide">
            <label htmlFor={inputId}>Name</label>
            <input
              id={inputId}
              aria-label="Tag name"
              className="tops-input"
              value={label}
              maxLength={80}
              onChange={(event) => setLabel(event.target.value)}
            />
          </div>
          {save.error ? (
            <div className="tops-field--wide">
              <OpsError title="Could not save the tag" error={save.error} />
            </div>
          ) : null}
          <div className="tops-form-actions">
            <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="tops-btn tops-btn--primary tops-btn--sm"
              disabled={save.loading || !label.trim()}
            >
              {save.loading ? 'Saving…' : isRename ? 'Rename' : 'Add tag'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
