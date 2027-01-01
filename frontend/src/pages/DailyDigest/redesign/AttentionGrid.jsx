import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DigestLink from '../DigestLink';
import DIGEST_COPY from './copy';
import { attentionDestination, attentionTone } from './digestRedesignModel';
import { count } from './drFormat';

export default function AttentionGrid({ rows, loading, day, picked = [] }) {
  const { t } = useCopy(DIGEST_COPY);
  function statusLine(row) {
    if (row.state === 'unmeasured')
      return t(['idling', 'moneyTheft'].includes(row.kind) ? 'notMeasured' : 'notTracked');
    if (row.state === 'pending') return t('afterDay');
    if (row.state === 'error' || row.count == null) return t('failed');
    if (row.count > 0) return t(`a_${row.kind}`);
    return t(row.period === 'live' ? 'noneNow' : 'noneDay');
  }

  /** Fuel loss is only known for some trucks: a "none" must not cover the others. */
  function coverageLine(row) {
    if (row.kind !== 'moneyTheft') return null;
    if (row.state === 'unmeasured') return t('lossNoLevel');
    const { trucks: total, checkedTrucks: a } = row.numbers || {};
    return a > 0 && a < total ? t('lossChecked', { a: count(a), total: count(total) }) : null;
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
        <ul className="dr-att-grid">
          {rows.map((row) => {
            const to = attentionDestination(row.kind, picked);
            const label = t(`k_${row.kind}`);
            const action = t('attOpen');
            const knownCount =
              row.count != null && !['unmeasured', 'pending', 'error'].includes(row.state);
            const status = statusLine(row);
            const covers = coverageLine(row);
            // The whole tile is the link (design): the number, the name and the
            // arrow travel together. A linked tile is named by its title alone,
            // so its count and status stay out of the accessible name.
            const tile = (linked) => (
              <>
                {linked ? null : <span className="sr-only">{action}</span>}
                <span className="dr-att-head">
                  <span className="dr-att-num" aria-hidden={linked ? 'true' : undefined}>
                    {count(knownCount ? row.count : null)}
                  </span>
                  <h3>{label}</h3>
                  {to ? (
                    <span className="dr-go" aria-hidden="true">
                      <ArrowUpRight size={14} strokeWidth={2.25} />
                    </span>
                  ) : null}
                </span>
                {row.state === 'unmeasured' ? (
                  <span className="dr-att-flag" aria-hidden={linked ? 'true' : undefined}>
                    {status}
                  </span>
                ) : (
                  <p className="dr-small" aria-hidden={linked ? 'true' : undefined}>
                    {status}
                  </p>
                )}
                {covers ? (
                  <p className="dr-small" aria-hidden={linked ? 'true' : undefined}>
                    {covers}
                  </p>
                ) : null}
              </>
            );
            return (
              <li key={row.kind} className="dr-att" data-tone={attentionTone(row)}>
                {to ? (
                  row.period === 'live' ? (
                    <Link to={to} className="dr-att-link" aria-label={`${action} ${label}`}>
                      {tile(true)}
                    </Link>
                  ) : (
                    <DigestLink
                      to={to}
                      day={day}
                      className="dr-att-link"
                      aria-label={`${action} ${label}`}
                    >
                      {tile(true)}
                    </DigestLink>
                  )
                ) : (
                  <div className="dr-att-link">{tile(false)}</div>
                )}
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
