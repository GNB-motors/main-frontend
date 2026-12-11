import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../../../hooks/useApi';
import OwnerValueService from '../../../services/OwnerValueService';
import useCopy from '../../../i18n/useCopy';
import { startOfDaysAgoIST } from '../dailyDigestLogic';
import DIGEST_COPY from './copy';
import { count, shortDay } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';
import FleetHealthCard from './FleetHealthCard';
import RefuellingCard from './RefuellingCard';

const truckTo = (reg) => `/vehicles/${encodeURIComponent(reg)}`;

/** "Fleet health and plans": health, downtime risk and the picked day's refuelling. */
export default function PlansSection({ day, isToday, picked, refreshTick }) {
  const { t, locale } = useCopy(DIGEST_COPY);
  const from = useMemo(() => startOfDaysAgoIST(1), []);
  const digest$ = useApi(
    (signal) =>
      OwnerValueService.getDigest(
        {
          from,
          efficiencyDays: 7,
          calendarDays: 14,
          trucks: picked.length ? picked.join(',') : undefined,
        },
        signal,
      ),
    [from, picked.join(','), refreshTick],
  );
  const data = digest$.data;
  const health = data?.healthScore ?? null;
  const down = keepPicked(data?.downtimeRisk?.vehicles || [], picked, (v) => v.registrationNumber)
    .slice()
    .sort((a, b) => (a.daysUntilDue ?? 99) - (b.daysUntilDue ?? 99));
  const refuel = data?.refuellingToday ?? null;

  const overdueTruck = (v) => v.risk === 'OVERDUE' || (v.kmUntilDue != null && v.kmUntilDue <= 0);
  const when = (v) => {
    if (overdueTruck(v))
      return v.kmUntilDue != null && v.kmUntilDue < 0
        ? t('overBy', { n: count(-v.kmUntilDue) })
        : t('overdue', { d: shortDay(v.projectedServiceDueDate, locale) });
    const d = Math.round(v.daysUntilDue ?? 0);
    const day = d <= 0 ? t('dueToday') : t('inDays', { n: d });
    return v.kmUntilDue != null ? `${day} · ${t('kmLeft', { n: count(v.kmUntilDue) })}` : day;
  };

  return (
    <section className="dr-stack" aria-labelledby="dr-plan-h" style={{ gap: 14 }}>
      <div>
        <h2 id="dr-plan-h" className="dr-section-title">
          {t('plansTitle')}
        </h2>
        <p className="dr-muted" style={{ marginTop: 4 }}>
          {t('plansSub')}
        </p>
      </div>
      {!data && digest$.loading ? <p className="dr-muted">…</p> : null}
      {!data && digest$.error ? (
        <p className="dr-notice">
          {t('plansFail')}
          <button type="button" className="dr-link" onClick={digest$.refetch}>
            {t('retry')}
          </button>
        </p>
      ) : null}
      {data ? <FleetHealthCard health={health} /> : null}
      {data ? (
        <div className="dr-grid-cards">
          <div className="dr-card">
            <h3>{t('downTitle')}</h3>
            {!down.length ? (
              <p className="dr-muted">{t('downNone')}</p>
            ) : (
              <>
                <p className="dr-big">{count(down.length)}</p>
                <p className="dr-small">{t('downBig')}</p>
                <ul className="dr-list">
                  {down.slice(0, 5).map((v) => (
                    <li key={v.id || v.registrationNumber}>
                      <Link to={truckTo(v.registrationNumber)} className="dr-plate">
                        {spacedPlate(v.registrationNumber)}
                      </Link>
                      <span
                        style={{
                          fontWeight: 600,
                          color: overdueTruck(v) ? 'var(--dr-bad)' : 'var(--dr-muted)',
                        }}
                      >
                        {when(v)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <RefuellingCard
            day={day}
            picked={picked}
            refreshTick={refreshTick}
            lowTank={
              isToday && refuel?.lowFuelThresholdL != null
                ? refuel.lowTankBeforeTrip?.length
                  ? t('lowTank', {
                      n: refuel.lowTankBeforeTrip.length,
                      l: count(refuel.lowFuelThresholdL),
                    })
                  : t('lowTankNone', { l: count(refuel.lowFuelThresholdL) })
                : null
            }
          />
        </div>
      ) : null}
    </section>
  );
}
