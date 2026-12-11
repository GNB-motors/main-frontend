import { Link } from 'react-router-dom';
import useCopy from '../../../i18n/useCopy';
import DigestLink from '../DigestLink';
import DIGEST_COPY from './copy';
import { ATTENTION_DESTINATION, attentionTone } from './digestRedesignModel';
import { count } from './drFormat';

/** "Needs attention": one box per kind, with its count; a box opens its page. */
export default function AttentionGrid({ rows, loading, day }) {
  const { t } = useCopy(DIGEST_COPY);

  const line = (row) => {
    if (row.state === 'unmeasured') return t('notTracked');
    if (row.state === 'pending') return t('afterDay');
    if (row.state === 'error') return t('failed');
    if (!(row.count > 0)) return row.period === 'live' ? t('noneNow') : t('noneDay');
    return t(`a_${row.kind}`);
  };

  return (
    <section className="dr-card" aria-labelledby="dr-att-h" style={{ order: 2 }}>
      <div>
        <h2 id="dr-att-h">{t('attTitle')}</h2>
        <p className="dr-muted" style={{ marginTop: 4 }}>
          {t('attSub')}
        </p>
      </div>
      {loading ? (
        <p className="dr-muted">…</p>
      ) : (
        <div className="dr-att-grid">
          {rows.map((row) => {
            const to = ATTENTION_DESTINATION[row.kind];
            const tone = attentionTone(row);
            const body = (
              <>
                <span className="dr-att-head">
                  <span className="dr-att-num">
                    {row.count == null || row.state === 'unmeasured' ? '—' : count(row.count)}
                  </span>
                  <span className={tone === 'red' ? 'dr-urgent' : undefined}>
                    {t(`k_${row.kind}`)}
                  </span>
                </span>
                <span className="dr-small">{line(row)}</span>
              </>
            );
            const props = { className: 'dr-att', 'data-tone': tone };
            if (!to)
              return (
                <div key={row.kind} {...props}>
                  {body}
                </div>
              );
            return row.period === 'live' ? (
              <Link key={row.kind} to={to} {...props}>
                {body}
              </Link>
            ) : (
              <DigestLink key={row.kind} to={to} day={day} {...props}>
                {body}
              </DigestLink>
            );
          })}
        </div>
      )}
    </section>
  );
}
