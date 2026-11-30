import { useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import TagSelect from '../shared/TagSelect';
import { opsErrorMessage } from '../shared/opsErrors';
import TripDetailService from './TripDetailService';
import '../shared/tripOps.css';
import './tripDetail.css';

/**
 * Add a paper to a load: its kind, number and date, and the photo or PDF.
 * The record is saved first (POST /loads/:id/documents), then the file goes
 * straight to storage on the URL that call returns. A file that fails to
 * upload leaves the paper saved and says so — nothing typed is lost.
 */
async function saveDocument({ id, body, file }, { signal, idempotencyKey } = {}) {
  const res = await TripOpsService.presignLoadDocument(
    { id, ...body, fileName: file?.name || null, mimeType: file?.type || null },
    { signal, idempotencyKey },
  );
  if (file && res?.upload?.url) {
    try {
      await TripDetailService.putFile(res.upload, file, signal);
    } catch (uploadError) {
      return { ...res, uploadError };
    }
  }
  return res;
}

export default function DocumentUploadDialog({ load, onClose, onSaved }) {
  const [form, setForm] = useState({ kindPath: null, number: '', documentAt: '', file: null });
  const [error, setError] = useState(null);
  const saveM = useOpsMutation(saveDocument);

  async function submit(event) {
    event.preventDefault();
    if (!form.kindPath) {
      setError('Choose which paper this is.');
      return;
    }
    try {
      const res = await saveM.mutate({
        id: load._id,
        file: form.file,
        body: {
          kind: { path: form.kindPath },
          number: form.number.trim() || null,
          documentAt: form.documentAt || null,
        },
      });
      if (res?.uploadError) {
        toast.warning(
          'The paper is saved, but the file did not upload. Try adding the file again.',
        );
      } else {
        toast.success('Paper added');
      }
      onSaved();
    } catch (err) {
      toast.error(opsErrorMessage(err));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-lg">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>Add a paper</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            The photo is read for its fields; a person confirms anything about money.
          </DialogDescription>
          <div className="tops-form">
            <div className="tops-field">
              <label htmlFor="tdx-doc-kind">Paper</label>
              <TagSelect
                id="tdx-doc-kind"
                domain="DOC_KIND"
                value={form.kindPath}
                onChange={(kindPath) => setForm((f) => ({ ...f, kindPath }))}
                required
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-doc-number">Number (optional)</label>
              <input
                id="tdx-doc-number"
                aria-label="Number (optional)"
                className="tops-input"
                value={form.number}
                onChange={(event) => setForm((f) => ({ ...f, number: event.target.value }))}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-doc-date">Dated (optional)</label>
              <input
                id="tdx-doc-date"
                aria-label="Dated (optional)"
                type="date"
                className="tops-input"
                value={form.documentAt}
                onChange={(event) => setForm((f) => ({ ...f, documentAt: event.target.value }))}
              />
            </div>
            <div className="tops-field">
              <label htmlFor="tdx-doc-file">Photo or PDF</label>
              <input
                id="tdx-doc-file"
                aria-label="Photo or PDF"
                type="file"
                accept="image/*,application/pdf"
                className="tops-input"
                onChange={(event) =>
                  setForm((f) => ({ ...f, file: event.target.files?.[0] || null }))
                }
              />
            </div>
            {error ? <span className="tdx-error-text tops-field--wide">{error}</span> : null}
            <div className="tops-form-actions">
              <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="tops-btn tops-btn--sm tops-btn--primary"
                disabled={saveM.loading}
              >
                {saveM.loading ? 'Saving…' : 'Add paper'}
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
