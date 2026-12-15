import { Link } from 'react-router-dom';
import useCopy from '../../../i18n/useCopy';
import DigestLink from '../DigestLink';
import DIGEST_COPY from './copy';
import { ATTENTION_DESTINATION, attentionTone } from './digestRedesignModel';
import { count } from './drFormat';

export default function AttentionGrid({ rows, loading, day }) {
  const { t } = useCopy(DIGEST_COPY);
  function statusLine(row) {
    if (row.state === 'unmeasured') return t('notTracked');
    if (row.state === 'pending') return t('afterDay');
    if (row.state === 'error' || row.count == null) return t('failed');
    if (row.count > 0) return t(`a_${row.kind}`);
    return t(row.period === 'live' ? 'noneNow' : 'noneDay');
  }

  return (
    <section className="dr-card dr-attention" aria-labelledby="dr-att-h">
      <div className="dr-card-head">
        <div>
          <h2 id="dr-att-h">{t('attTitle')}</h2>
          <p className="dr-muted">{t('attSummary')}</p>
        </div>
      </div>
      {loading ? (
        <p className="dr-muted" role="status">
          {t('attLoading')}
        </p>
      ) : rows.length ? (
        <ul className="dr-att-list">
          {rows.map((row) => {
            const to = ATTENTION_DESTINATION[row.kind];
            const label = t(`k_${row.kind}`);
            const action = t('attOpen');
            const knownCount =
              row.count != null && !['unmeasured', 'pending', 'error'].includes(row.state);
            const linkProps = {
              className: 'dr-att-action',
              'aria-label': `${action} · ${label}`,
            };
            return (
              <li key={row.kind} className="dr-att" data-tone={attentionTone(row)}>
                <div className="dr-att-head">
                  <span className="dr-att-num">{count(knownCount ? row.count : null)}</span>
                  <h3>{label}</h3>
                </div>
                <p className="dr-small">{statusLine(row)}</p>
                {to &&
                  (row.period === 'live' ? (
                    <Link to={to} {...linkProps}>
                      {action}
                    </Link>
                  ) : (
                    <DigestLink to={to} day={day} {...linkProps}>
                      {action}
                    </DigestLink>
                  ))}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="dr-att-empty">{t('attUnavailable')}</p>
      )}
    </section>
  );
}
