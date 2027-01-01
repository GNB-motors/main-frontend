import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count, inr, pct } from './drFormat';

/** The five headline numbers; each opens the page behind it. */
export default function KpiTiles({ values, isToday, day }) {
  const { t } = useCopy(DIGEST_COPY);
  const v = values;
  const tripsTo = `/auto-trips?range=custom&from=${day}&to=${day}`;
  const delta = (d) =>
    d == null ? null : (
      <span className={d >= 0 ? 'dr-up' : 'dr-down'}>{t('vsWeek', { pct: pct(d) })}</span>
    );

  const tiles = [
    {
      key: 'moving',
      label: t('kMoving'),
      value: count(v.moving),
      sub:
        v.trucks != null
          ? `${t('ofTrucks', { n: count(v.trucks) })}${v.live ? ` · ${t('live')}` : ''}`
          : null,
      to: '/live-tracking?status=moving',
    },
    {
      key: 'trips',
      label: isToday ? t('kTripsToday') : t('kTrips'),
      value: count(v.trips),
      sub: v.trips == null ? t('notCounted') : delta(v.tripsDelta),
      to: tripsTo,
    },
    {
      key: 'km',
      label: isToday ? t('kKmToday') : t('kKm'),
      value: count(v.km),
      sub:
        v.km == null ? (
          t('notCounted')
        ) : (
          <>
            {delta(v.kmDelta)}
            {v.kmPartial ? ` · ${t(isToday ? 'stillCounting' : 'kmNotMeasured')}` : null}
          </>
        ),
      extra:
        v.emptyKm != null && v.loadedKm != null && v.loadedKm + v.emptyKm > 0 ? (
          <>
            <span className="dr-kpi-bar" aria-hidden="true">
              <span style={{ width: `${(v.loadedKm / (v.loadedKm + v.emptyKm)) * 100}%` }} />
            </span>
            <span className="dr-small">
              {count(v.loadedKm)} km {t('withLoad')} · {count(v.emptyKm)} km {t('empty')}
            </span>
          </>
        ) : null,
      to: tripsTo,
    },
    {
      key: 'lost',
      label: isToday ? t('kLostToday') : t('kLost'),
      value: inr(v.lost),
      sub:
        v.lost == null
          ? t(v.lostUnchecked ? 'notMeasured' : 'notCounted')
          : v.lostPartial
            ? t('incomplete')
            : t('estimated'),
      tone: v.lost > 0 ? 'act' : null,
      to: '#dr-fuel-cost',
    },
    {
      key: 'dark',
      label: isToday ? t('kDark') : t('kDarkNow'),
      value: count(v.dark),
      sub: t('noSignal'),
      to: '/live-tracking?status=offline',
    },
  ];

  return (
    <div className="dr-kpis">
      {tiles.map((tile) => {
        const body = (
          <>
            <span className="dr-kpi-top">
              <span className="dr-kpi-label">{tile.label}</span>
              <span className="dr-go" aria-hidden="true">
                <ArrowUpRight size={14} strokeWidth={2.25} />
              </span>
            </span>
            <span className="dr-kpi-value">{tile.value}</span>
            {tile.sub ? <span className="dr-small">{tile.sub}</span> : null}
            {tile.extra || null}
          </>
        );
        return tile.to.startsWith('#') ? (
          <a key={tile.key} href={tile.to} className="dr-kpi" data-tone={tile.tone || undefined}>
            {body}
          </a>
        ) : (
          <Link key={tile.key} to={tile.to} className="dr-kpi" data-tone={tile.tone || undefined}>
            {body}
          </Link>
        );
      })}
    </div>
  );
}
