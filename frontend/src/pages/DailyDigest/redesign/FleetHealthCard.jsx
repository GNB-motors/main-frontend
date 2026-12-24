import { CircleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { healthParts } from './digestRedesignModel';
import { count, decimal } from './drFormat';

/**
 * Fleet health, full width: the score and grade on the left; on the right
 * each part with what it checks, the fleet's value, the share still standing
 * and the marks it took away; then the sum that makes the score.
 */
export default function FleetHealthCard({ health }) {
  const { t } = useCopy(DIGEST_COPY);
  if (health?.score == null)
    return (
      <div className="dr-card">
        <h3>{t('healthTitle')}</h3>
        <p className="dr-muted">{t('notAvailable')}</p>
      </div>
    );
  const parts = healthParts(health);

  const valueOf = (p) => {
    if (p.unmeasured) return t('hvUnmeasured');
    const v = p.value;
    if (!v) return p.detail || '—';
    if (p.key === 'utilization') return t('hvEmpty', { pct: decimal(v.pct) });
    if (p.key === 'mileage') return t('hvKmpl', { v: decimal(v.kmpl), target: decimal(v.target) });
    return t('hvTrucks', { n: count(v.n), total: count(v.total) });
  };
  const counted = parts.filter((p) => !p.unmeasured);
  const sum = `100 − ${counted.map((p) => decimal(p.lost ?? 0)).join(' − ')} = ${count(health.score)}`;

  return (
    <div className="dr-card dr-health">
      <div className="dr-health-score">
        <h3>{t('healthTitle')}</h3>
        <p className="dr-huge">
          {count(health.score)}
          <span className="dr-muted" style={{ fontSize: 13 }}>
            {' '}
            / 100
          </span>
        </p>
        {health.grade ? <span className="dr-tag">{t('grade', { g: health.grade })}</span> : null}
        {!health.grade && health.measuredPct != null ? (
          <p className="dr-health-alert">
            <CircleAlert size={15} aria-hidden="true" />
            {t('hNoGrade', { pct: count(health.measuredPct) })}
          </p>
        ) : null}
        <p className="dr-muted">{t('hHow')}</p>
      </div>

      <div className="dr-health-parts">
        <div className="dr-health-row dr-health-row--head" aria-hidden="true">
          <span>{t('hColPart')}</span>
          <span>{t('hColValue')}</span>
          <span />
          <span>{t('hColLost')}</span>
        </div>
        {parts.map((p) => (
          <div key={p.key} className="dr-health-row">
            <span>
              <strong>{t(`hp_${p.key}`)}</strong>
              <span className="dr-small">{t(`hw_${p.key}`)}</span>
              {p.missing ? (
                <span className="dr-health-alert">
                  <CircleAlert size={15} aria-hidden="true" />
                  {t('hDocsMissing', { n: count(p.missing.n), total: count(p.missing.total) })}
                  <Link to="/vehicles/dashboard?docFilter=MISSING_ANY">{t('hDocsAdd')}</Link>
                </span>
              ) : null}
            </span>
            <span className="dr-health-value">{valueOf(p)}</span>
            <span className="dr-bar" aria-hidden="true">
              <span style={{ width: `${p.left * 100}%`, background: 'var(--b700)' }} />
            </span>
            <span className="dr-health-lost">
              {p.unmeasured
                ? t('hNotCounted')
                : p.lost > 0
                  ? t('lostOf', { n: decimal(p.lost), max: count(p.weight) })
                  : t('lostNone', { max: count(p.weight) })}
            </span>
          </div>
        ))}
        <p className="dr-health-sum">{sum}</p>
      </div>
    </div>
  );
}
