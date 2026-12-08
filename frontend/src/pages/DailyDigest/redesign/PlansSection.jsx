import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../../../hooks/useApi';
import OwnerValueService from '../../../services/OwnerValueService';
import useCopy from '../../../i18n/useCopy';
import { startOfDaysAgoIST } from '../dailyDigestLogic';
import DIGEST_COPY from './copy';
import { count, inr, shortDay } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';
import FleetHealthCard from './FleetHealthCard';

const truckTo = (reg) => `/vehicles/${encodeURIComponent(reg)}`;

/** "Fleet health and plans": health, downtime risk and today's refuelling. */
export default function PlansSection({ picked, refreshTick }) {
  const { t, locale } = useCopy(DIGEST_COPY);
  const from = useMemo(() => startOfDaysAgoIST(1), []);
  const digest$ = useApi(
    (signal) => OwnerValueService.getDigest({ from, efficiencyDays: 7, calendarDays: 14 }, signal),
    [from, refreshTick],
  );
  const data = digest$.data;
  const health = data?.healthScore ?? null;
  const down = keepPicked(data?.downtimeRisk?.vehicles || [], picked, (v) => v.registrationNumber)
    .slice()
    .sort((a, b) => (a.daysUntilDue ?? 99) - (b.daysUntilDue ?? 99));
  const refuel = data?.refuellingToday ?? null;
  const fills = keepPicked(refuel?.fills || [], picked, (f) => f.registrationNumber)
    .slice()
    .sort((a, b) => (b.litres ?? 0) - (a.litres ?? 0));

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

          <div className="dr-card">
            <h3>{t('refuelTitle')}</h3>
            {!refuel?.fills?.length ? (
              <p className="dr-muted">{t('refuelNone')}</p>
            ) : (
              <>
                <p className="dr-big">{inr(refuel.spendInr)}</p>
                <p style={{ fontSize: 13 }}>
                  <strong>{count(refuel.totalCount ?? refuel.fills.length)}</strong> {t('fills')} ·{' '}
                  <strong>{count(refuel.litresFilled)} L</strong>
                </p>
                <ul className="dr-list">
                  {fills.slice(0, 4).map((f, i) => (
                    <li key={`${f.registrationNumber}-${f.refuelTime || i}`}>
                      <Link to={truckTo(f.registrationNumber)} className="dr-plate">
                        {spacedPlate(f.registrationNumber)}
                      </Link>
                      <span>
                        {count(f.litres)} L · {inr(f.amountInr)}
                      </span>
                    </li>
                  ))}
                </ul>
                {refuel.totalCount != null ? (
                  <p className="dr-small">
                    {t('tankChecked', {
                      v: count(refuel.verifiedCount ?? 0),
                      n: count(refuel.totalCount),
                    })}
                  </p>
                ) : null}
                {refuel.lowFuelThresholdL != null ? (
                  <p className="dr-small">
                    {refuel.lowTankBeforeTrip?.length
                      ? t('lowTank', {
                          n: refuel.lowTankBeforeTrip.length,
                          l: count(refuel.lowFuelThresholdL),
                        })
                      : t('lowTankNone', { l: count(refuel.lowFuelThresholdL) })}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
