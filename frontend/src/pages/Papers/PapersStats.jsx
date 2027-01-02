import useCopy from '@/i18n/useCopy';
import OpsStat from '../TripOps/shared/OpsStat';
import PAPERS_COPY from './copy';
import { durationText, kindText, whenText } from './papersModel';

/** Four answers before the list: what needs you, what runs out next, what already did, what is fine. */
export default function PapersStats({ summary, now, onOpen }) {
  const { t, locale } = useCopy(PAPERS_COPY);
  const { counts, needsByKind, next, lastExpired } = summary;

  return (
    <div className="tops-stats">
      <OpsStat
        label={t('statNeeds')}
        figure={counts.needs}
        note={
          needsByKind.map(([kind, n]) => `${kindText(kind, t)}: ${n}`).join(' · ') ||
          t('statNeedsNone')
        }
      />
      <OpsStat
        label={t('statNext')}
        figure={next ? durationText(new Date(next.deadlineAt).getTime() - now, t) : '—'}
        unknown={!next}
        note={
          next
            ? [kindText(next.kind, t), next.vehicleReg, whenText(next.deadlineAt, locale, now)]
                .filter(Boolean)
                .join(' · ')
            : t('statNextNone')
        }
        action={
          next ? (
            <button
              type="button"
              className="tops-link"
              aria-label={`${t('statNext')}: ${t('view')}`}
              onClick={() => onOpen(next.id)}
            >
              {t('view')}
            </button>
          ) : null
        }
      />
      <OpsStat
        label={t('statExpired')}
        figure={counts.expired}
        bad={counts.expired > 0}
        note={
          lastExpired
            ? t('statExpiredLast', { when: whenText(lastExpired.deadlineAt, locale, now) })
            : t('statExpiredNone')
        }
      />
      <OpsStat label={t('statOnTrack')} figure={counts.onTrack} note={t('statOnTrackNote')} />
    </div>
  );
}
