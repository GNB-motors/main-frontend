import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import useCopy from '@/i18n/useCopy';
import PaperFormFields from './PaperFormFields';
import PAPERS_COPY from './copy';
import { formBody, formDefaults, formOf, formProblem } from './paperActions';
import { kindText, whenText } from './papersModel';

const WORDS = {
  reject: { title: 'rejectTitle', hint: 'rejectHint', go: 'actReject' },
  extended: { title: 'extendedTitle', hint: 'extendedHint', go: 'save' },
  pod: { title: 'podTitle', hint: 'podHint', go: 'save' },
};

/**
 * The form a step needs before it runs: the reason of a rejection, the new end
 * of a pass, the time a POD came in. It stays open, with what was typed, when
 * the server says no. `nested` gives it its own scrim over the paper's sheet.
 */
export default function PaperActionDialog({ paper, action, nested, busy, onClose, onConfirm }) {
  const { t, locale } = useCopy(PAPERS_COPY);
  const form = formOf(action);
  const words = WORDS[form];
  const [values, setValues] = useState(() => formDefaults(form));
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    const problem = formProblem(form, values, paper);
    if (problem) {
      setError(t(problem, { when: whenText(paper.deadlineAt, locale) }));
      return;
    }
    setError(null);
    const outcome = await onConfirm(formBody(form, values));
    if (!outcome.ok) setError(outcome.text);
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="papers-dialog max-w-md" forceBackdrop={nested}>
        <form onSubmit={submit} noValidate>
          <div>
            <DialogTitle className="papers-dialog-title">{t(words.title)}</DialogTitle>
            <p className="papers-dialog-paper">
              {[kindText(paper.kind, t), paper.number, paper.vehicleReg]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <DialogDescription className="papers-dialog-hint">{t(words.hint)}</DialogDescription>
          <PaperFormFields
            form={form}
            values={values}
            onChange={(field, value) => setValues((old) => ({ ...old, [field]: value }))}
          />
          {error ? (
            <p className="papers-dialog-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="tops-form-actions">
            <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
              {t('cancel')}
            </button>
            <button
              type="submit"
              className={`tops-btn tops-btn--sm ${form === 'reject' ? 'papers-btn-bad' : 'tops-btn--primary'}`}
              disabled={busy || (form === 'reject' && !values.reason.trim())}
            >
              {busy ? t('saving') : t(words.go)}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
