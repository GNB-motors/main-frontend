import EmptyState from '@/components/cluster/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import useApi from '@/hooks/useApi';
import useCopy from '@/i18n/useCopy';
import PapersError from './PapersError';
import PapersService from './PapersService';
import PAPERS_COPY from './copy';
import { eventText, whenText } from './papersModel';

/** What already happened to one paper, latest first. `asOf` re-reads it with the board. */
export default function PaperHistory({ paperId, asOf, now }) {
  const { t, locale } = useCopy(PAPERS_COPY);
  const history = useApi((signal) => PapersService.history(paperId, signal), [paperId, asOf], {
    scopeKey: `papers:history:${paperId}`,
  });
  const events = [...(history.data?.events || [])].reverse();

  let content;
  if (history.error && !history.data) {
    content = (
      <PapersError title={t('historyFail')} error={history.error} onRetry={history.refetch} />
    );
  } else if (!history.data) {
    content = (
      <div className="tops-skeleton" role="status" aria-busy="true">
        <span className="sr-only">{t('historyLoading')}</span>
        {['a', 'b', 'c'].map((key) => (
          <Skeleton key={key} className="h-11 w-full" />
        ))}
      </div>
    );
  } else if (!events.length) {
    content = <EmptyState compact title={t('historyEmpty')} hint={t('historyEmptyHint')} />;
  } else {
    content = (
      <ol className="papers-history">
        {events.map((event) => {
          const { title, text, sentTo, tone } = eventText(event, t);
          return (
            <li key={`${event.at}:${event.type}:${event.rung}:${event.text}`} data-tone={tone}>
              <div>
                <strong>{title}</strong>
                <time dateTime={event.at || undefined}>{whenText(event.at, locale, now)}</time>
              </div>
              {text ? <p>{text}</p> : null}
              {sentTo ? <p className="papers-history-to">{sentTo}</p> : null}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <section className="papers-history-wrap" aria-label={t('history')}>
      <h3>{t('history')}</h3>
      {content}
    </section>
  );
}
