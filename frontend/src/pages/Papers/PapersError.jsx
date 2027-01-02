import { AlertCircle } from 'lucide-react';
import EmptyState from '@/components/cluster/EmptyState';
import useCopy from '@/i18n/useCopy';
import { describeError } from '@/errors/errorMessages';
import { isNotFound } from '../TripOps/shared/opsErrors';
import PAPERS_COPY from './copy';

/**
 * A read that failed, in its own block, with Try again. A 404 is a server that
 * does not serve papers yet: an empty state, because trying again cannot help.
 */
export default function PapersError({ title, error, onRetry, card = false }) {
  const { t } = useCopy(PAPERS_COPY);
  const block = isNotFound(error) ? (
    <EmptyState title={t('unavailable')} hint={t('unavailableHint')} />
  ) : (
    <div className="tops-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{describeError(error).message}</p>
      </div>
      <button type="button" className="tops-btn tops-btn--sm" onClick={() => onRetry()}>
        {t('retry')}
      </button>
    </div>
  );
  return card ? <section className="tops-card">{block}</section> : block;
}
