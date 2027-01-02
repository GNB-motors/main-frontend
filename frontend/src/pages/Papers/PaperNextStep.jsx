import { ExternalLink } from 'lucide-react';
import useCopy from '@/i18n/useCopy';
import PAPERS_COPY from './copy';
import { actionText, openActions } from './paperActions';
import { shownState } from './papersModel';

/**
 * The one step on a row. Only a paper that needs a person offers it there; a
 * bill to accept or reject is a choice, so its row opens the paper instead.
 */
export default function PaperNextStep({ paper, now, busy, onOpen, onAct }) {
  const { t } = useCopy(PAPERS_COPY);
  const state = shownState(paper, now);
  const loud = state === 'AT_RISK' || state === 'EXPIRED';
  const [action] = loud ? openActions(paper, state) : [];
  const stop = (handler) => (event) => {
    event.stopPropagation();
    handler?.();
  };

  if (!action) {
    return (
      <button type="button" className="tops-link" onClick={stop(onOpen)}>
        {t('view')}
      </button>
    );
  }
  if (action.url) {
    return (
      <a
        className="tops-btn tops-btn--sm tops-btn--tinted"
        href={action.url}
        target="_blank"
        rel="noreferrer"
        onClick={stop()}
      >
        {actionText(action, t)}
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    );
  }
  const choice = paper.kind === 'EWB_REJECT_WINDOW';
  return (
    <button
      type="button"
      className="tops-btn tops-btn--sm tops-btn--tinted"
      disabled={busy}
      onClick={stop(choice ? onOpen : () => onAct(action))}
    >
      {choice ? t('decide') : actionText(action, t)}
    </button>
  );
}
