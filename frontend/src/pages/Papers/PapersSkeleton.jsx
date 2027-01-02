import { Skeleton } from '@/components/ui/skeleton';
import useCopy from '@/i18n/useCopy';
import PAPERS_COPY from './copy';

/** The board's own shape while it loads: four stat cards, the tab bar, the list. */
export default function PapersSkeleton() {
  const { t } = useCopy(PAPERS_COPY);
  return (
    <div className="papers-skeleton" role="status" aria-busy="true">
      <span className="sr-only">{t('loading')}</span>
      <div className="tops-stats">
        {['needs', 'next', 'expired', 'onTrack'].map((key) => (
          <div key={key} className="tops-card">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-16" />
            <Skeleton className="h-4 w-40 max-w-full" />
          </div>
        ))}
      </div>
      <div className="tops-tabs">
        <Skeleton className="h-9 w-80 max-w-full" />
      </div>
      <div className="tops-card">
        {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
          <Skeleton key={key} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}
