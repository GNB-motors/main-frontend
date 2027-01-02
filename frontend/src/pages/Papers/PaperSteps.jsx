import { ExternalLink } from 'lucide-react';
import useCopy from '@/i18n/useCopy';
import PAPERS_COPY from './copy';
import { actionText } from './paperActions';

/** Every step a paper offers, the main one first. Rejecting a bill is never the main one. */
export default function PaperSteps({ actions, busy, onAct }) {
  const { t } = useCopy(PAPERS_COPY);
  return actions.map((action, index) => {
    const tone =
      action.code === 'REJECT_EWB' ? ' tops-btn--danger' : index === 0 ? ' tops-btn--primary' : '';
    const className = `tops-btn${tone}`;
    if (action.url) {
      return (
        <a
          key={action.code}
          className={className}
          href={action.url}
          target="_blank"
          rel="noreferrer"
        >
          {actionText(action, t)}
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      );
    }
    return (
      <button
        key={action.code}
        type="button"
        className={className}
        disabled={busy}
        onClick={() => onAct(action)}
      >
        {actionText(action, t)}
      </button>
    );
  });
}
