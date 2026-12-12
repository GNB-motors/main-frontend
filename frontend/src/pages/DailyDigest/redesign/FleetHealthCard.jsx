import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, FileCheck2, Fuel, Gauge, HeartPulse, Route } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { DrEmpty } from './DrState';
import { healthParts } from './digestRedesignModel';
import { count, decimal } from './drFormat';

const PART_ICON = {
  theft: Fuel,
  utilization: Route,
  compliance: FileCheck2,
  mileage: Gauge,
};

/**
 * Fleet health, full width: the score and grade on the left; on the right
 * each checked area with its fleet value, blue progress bar, score earned
 * (or "Not graded" when no data/docs exist), and a "Why this score" button
 * explaining why points were cut or awarded.
 */
export default function FleetHealthCard({ health }) {
  const { t } = useCopy(DIGEST_COPY);
  const [openKey, setOpenKey] = useState(null);

  if (health?.score == null)
    return (
      <div className="dr-card">
        <h3>{t('healthTitle')}</h3>
        <DrEmpty icon={HeartPulse} title={t('notAvailable')} reason={t('healthEmptySub')} />
      </div>
    );

  const parts = healthParts(health);
  const gradedParts = parts.filter((p) => !p.unmeasured);
  const gradedWeight = gradedParts.reduce((s, p) => s + p.weight, 0);
  const gradedScore = Math.round(gradedParts.reduce((s, p) => s + (p.earned ?? 0), 0) * 10) / 10;

  const valueOf = (p) => {
    if (p.unmeasured) {
      return p.key === 'compliance' ? t('hNoDocsVal') : t('hNotMeasured');
    }
    const v = p.value;
    if (!v) return p.detail || '—';
    if (p.key === 'utilization') return t('hvEmpty', { pct: decimal(v.pct) });
    if (p.key === 'mileage') return t('hvKmpl', { v: decimal(v.kmpl), target: decimal(v.target) });
    return t('hvTrucks', { n: count(v.n), total: count(v.total) });
  };

  const reasonOf = (p) => {
    if (p.unmeasured) return t(`hWhy_${p.key}_skip`);
    const v = p.value || {};
    const vars = {
      max: count(p.weight),
      cut: decimal(p.lost ?? 0),
      earned: decimal(p.earned ?? 0),
      n: count(v.n ?? 0),
      total: count(v.total ?? 0),
      pct: decimal(v.pct ?? 0),
      v: decimal(v.kmpl ?? 0),
      target: decimal(v.target ?? 0),
    };
    return p.lost > 0 ? t(`hWhy_${p.key}_cut`, vars) : t(`hWhy_${p.key}_full`, vars);
  };

  const sum =
    gradedWeight > 0 && gradedWeight < 100
      ? `${t('hTotalLabel')}: ${gradedParts.map((p) => decimal(p.earned ?? 0)).join(' + ')} = ${decimal(gradedScore)} / ${count(gradedWeight)} (${t('hGradedNote', { graded: count(gradedWeight) })})`
      : `${t('hTotalLabel')}: ${gradedParts.map((p) => decimal(p.earned ?? 0)).join(' + ')} = ${count(health.score)} / 100`;

  return (
    <div className="dr-card dr-health">
      <div className="dr-health-score">
        <div className="dr-health-top">
          <h3>{t('healthTitle')}</h3>
          {health.grade ? <span className="dr-tag">{t('grade', { g: health.grade })}</span> : null}
        </div>
        <div className="dr-health-mid">
          <p className="dr-huge">
            {count(health.score)}
            <span className="dr-muted" style={{ fontSize: 14 }}>
              {' '}
              / 100
            </span>
          </p>
          <span className="dr-bar" aria-hidden="true">
            <span
              style={{
                width: `${Math.max(0, Math.min(100, Number(health.score) || 0))}%`,
                background: 'var(--b700)',
              }}
            />
          </span>
          <p className="dr-muted">{t('hHow')}</p>
        </div>
        <p className="dr-health-foot">
          {t('hCheckedCount', { n: count(gradedParts.length), total: count(parts.length) })}
        </p>
      </div>

      <div className="dr-health-parts">
        <div className="dr-health-row dr-health-row--head" aria-hidden="true">
          <span>{t('hColPart')}</span>
          <span>{t('hColValue')}</span>
          <span />
          <span>{t('hColLost')}</span>
        </div>
        {parts.map((p) => {
          const isOpen = openKey === p.key;
          const label = t(`hp_${p.key}`);
          const Icon = PART_ICON[p.key] || HeartPulse;
          return (
            <div key={p.key} className="dr-health-item" data-unmeasured={p.unmeasured || undefined}>
              <div className="dr-health-row">
                <span className="dr-health-part">
                  <span className="dr-health-icon" aria-hidden="true">
                    <Icon size={16} strokeWidth={2} />
                  </span>
                  <span className="dr-health-part-text">
                    <strong>{label}</strong>
                    <span className="dr-small">{t(`hw_${p.key}`)}</span>
                    <button
                      type="button"
                      className="dr-health-why-btn"
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? t('hWhyHide') : t('hWhyBtn')} · ${label}`}
                      onClick={() => setOpenKey(isOpen ? null : p.key)}
                    >
                      {isOpen ? t('hWhyHide') : t('hWhyBtn')}
                      <ChevronDown size={13} aria-hidden="true" data-open={isOpen || undefined} />
                    </button>
                  </span>
                </span>
                <span className="dr-health-value">{valueOf(p)}</span>
                <span className="dr-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${p.unmeasured ? 0 : Math.max(4, p.left * 100)}%`,
                      background: 'var(--b700)',
                    }}
                  />
                </span>
                <span className="dr-health-lost">
                  {p.unmeasured ? (
                    <span className="dr-health-ungraded">{t('hNotGraded')}</span>
                  ) : (
                    t('scoreOf', { n: decimal(p.earned), max: count(p.weight) })
                  )}
                </span>
              </div>
              <div className="dr-collapse" data-open={isOpen || undefined} aria-hidden={!isOpen}>
                <div className="dr-collapse-inner">
                  <div className="dr-health-why">
                    <p className="dr-small">{reasonOf(p)}</p>
                    {p.unmeasured && p.key === 'compliance' ? (
                      <Link to="/vehicles/dashboard" className="dr-work-action dr-health-docs-link">
                        {t('hOpenDocs')}
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <p className="dr-health-sum">{sum}</p>
      </div>
    </div>
  );
}
