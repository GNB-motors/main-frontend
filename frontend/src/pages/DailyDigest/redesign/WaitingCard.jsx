import { Link } from 'react-router-dom';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count } from './drFormat';

const TITLE = { issues: 'wIssues', fuel: 'wFuel', questions: 'wPlaces', accounts: 'wAccounts' };

/** "Waiting on you": the digest's actions, most urgent first, each with one Review button. */
export default function WaitingCard({ rows, loading }) {
  const { t } = useCopy(DIGEST_COPY);

  const line = (row) => {
    if (row.id === 'issues') {
      if (!(row.count > 0)) return t('wIssuesNone');
      const parts = [];
      if (row.cautions != null) parts.push(t('wCautions', { n: count(row.cautions) }));
      if (row.first) parts.push(t('wStart', { name: row.first }));
      return parts.join(' · ');
    }
    if (row.id === 'questions')
      return row.places.length
        ? t('wPlacesStart', { names: row.places.join(', ') })
        : t('wPlacesL');
    if (row.id === 'accounts') return row.count > 0 ? t('wAccountsL') : t('wAccountsNone');
    return row.fuelNoBills ? t('wFuelNoBills') : t('wFuelL');
  };

  return (
    <section className="dr-card" aria-labelledby="dr-wait-h" style={{ order: 3 }}>
      <h2 id="dr-wait-h">{t('waitTitle')}</h2>
      {loading ? (
        <p className="dr-muted">…</p>
      ) : !rows.length ? (
        <p className="dr-muted">{t('waitNone')}</p>
      ) : (
        <ul className="dr-wait-list">
          {rows.map((row) => (
            <li key={row.id} className="dr-wait" data-tone={row.tone}>
              <span className={row.tone === 'act' ? 'dr-wait-count dr-urgent' : 'dr-wait-count'}>
                {row.count == null ? '—' : count(row.count)}
              </span>
              <span className="dr-wait-text">
                <strong>{t(TITLE[row.id] || row.id)}</strong>
                <span className="dr-small">{line(row)}</span>
              </span>
              <Link
                to={row.to}
                className={
                  row.tone === 'act'
                    ? 'dr-btn dr-btn--primary dr-btn--small'
                    : 'dr-btn dr-btn--small'
                }
              >
                {t('review')}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
