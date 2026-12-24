import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Fuel,
  MapPin,
  WifiOff,
} from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { DrEmpty, DrSkeleton } from './DrState';
import { count } from './drFormat';

const TASKS = {
  issues: { title: 'wIssues', detail: 'wIssuesL', action: 'wOpenIssues', icon: AlertTriangle },
  fuel: { title: 'wFuel', detail: 'wFuelL', action: 'wOpenFuel', icon: Fuel },
  questions: { title: 'wPlaces', detail: 'wPlacesL', action: 'wOpenPlaces', icon: MapPin },
  accounts: { title: 'wAccounts', detail: 'wAccountsL', action: 'wOpenAccounts', icon: WifiOff },
};

export default function WaitingCard({ rows, loading, error = false, onRetry = null }) {
  const { t } = useCopy(DIGEST_COPY);
  return (
    <section className="dr-card dr-work-card" aria-labelledby="dr-wait-h">
      <div>
        <h2 id="dr-wait-h">{t('waitTitle')}</h2>
        <p className="dr-muted">{t('waitIntro')}</p>
      </div>
      {loading ? (
        <ul className="dr-wait-list" aria-busy="true" aria-label={t('waitLoading')}>
          {[0, 1, 2].map((i) => (
            <li key={i} className="dr-wait">
              <DrSkeleton width={40} height={40} radius={9} />
              <div className="dr-wait-text">
                <DrSkeleton width="55%" height={15} />
                <DrSkeleton width="85%" height={12} />
              </div>
              <DrSkeleton width={96} height={34} radius={8} />
            </li>
          ))}
        </ul>
      ) : error && !rows.length ? (
        <DrEmpty
          icon={AlertCircle}
          title={t('waitFail')}
          reason={t('waitFailSub')}
          tone="bad"
          action={
            onRetry ? (
              <button type="button" className="dr-work-action" onClick={onRetry}>
                {t('retry')}
              </button>
            ) : null
          }
        />
      ) : !rows.length ? (
        <DrEmpty icon={CheckCircle2} title={t('waitNone')} reason={t('waitNoneSub')} tone="good" />
      ) : (
        <>
          <ul className="dr-wait-list">
            {rows.map((row) => {
              const task = TASKS[row.id] || TASKS.issues;
              const Icon = task.icon;
              const description =
                row.id === 'issues' && row.count === 0
                  ? 'wIssuesNone'
                  : row.fuelNoBills
                    ? 'wFuelNoBills'
                    : task.detail;
              const starter =
                row.first ||
                (Array.isArray(row.places) && row.places.length ? row.places.join(', ') : null);
              return (
                <li key={row.id} className="dr-wait" data-tone={row.tone}>
                  <span className="dr-wait-icon" aria-hidden="true">
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <div className="dr-wait-text">
                    <div className="dr-wait-head">
                      {row.count > 0 ? (
                        <span
                          className={
                            row.tone === 'act' ? 'dr-wait-count dr-urgent' : 'dr-wait-count'
                          }
                        >
                          {count(row.count)}
                        </span>
                      ) : row.count == null ? (
                        <span className="dr-wait-pill">
                          {row.fuelNoBills ? t('wNoBillsTag') : t('wNeedsCheck')}
                        </span>
                      ) : null}
                      <h3>{t(task.title)}</h3>
                    </div>
                    <p className="dr-small">{t(description)}</p>
                    {starter ? (
                      <p className="dr-wait-starter">{t('wStart', { name: starter })}</p>
                    ) : null}
                    {row.cautions > 0 ? (
                      <p className="dr-wait-warn">{t('wCautions', { n: count(row.cautions) })}</p>
                    ) : null}
                  </div>
                  <Link
                    to={row.to}
                    className={`dr-wait-cta${row.tone === 'act' ? ' dr-wait-cta--primary' : ''}`}
                  >
                    {t(task.action)}
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="dr-wait-foot">{t('waitFoot')}</p>
        </>
      )}
    </section>
  );
}
