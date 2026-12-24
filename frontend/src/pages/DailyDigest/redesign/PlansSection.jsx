import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronDown, ChevronRight, Wrench } from 'lucide-react';
import useApi from '../../../hooks/useApi';
import OwnerValueService from '../../../services/OwnerValueService';
import useCopy from '../../../i18n/useCopy';
import { startOfDaysAgoIST } from '../dailyDigestLogic';
import DIGEST_COPY from './copy';
import { DrEmpty, DrSkeleton } from './DrState';
import { count, shortDay } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';
import FleetHealthCard from './FleetHealthCard';
import RefuellingCard from './RefuellingCard';

const DOWN_SHOWN = 5;
const truckTo = (reg) => `/vehicles/${encodeURIComponent(reg)}`;

/** "Fleet health and plans": health, downtime risk and the picked day's refuelling. */
export default function PlansSection({ day, isToday, picked, refreshTick }) {
  const { t, locale } = useCopy(DIGEST_COPY);
  const [downOpen, setDownOpen] = useState(false);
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
  const overdueCount = down.filter(overdueTruck).length;
  const soonCount = Math.max(0, down.length - overdueCount);
  const shownDown = downOpen ? down : down.slice(0, DOWN_SHOWN);

  const when = (v) => {
    if (overdueTruck(v))
      return v.kmUntilDue != null && v.kmUntilDue < 0
        ? t('overBy', { n: count(-v.kmUntilDue) })
        : t('overdue', { d: shortDay(v.projectedServiceDueDate, locale) });
    const d = Math.round(v.daysUntilDue ?? 0);
    const dayLabel = d <= 0 ? t('dueToday') : t('inDays', { n: d });
    return v.kmUntilDue != null
      ? `${dayLabel} · ${t('kmLeft', { n: count(v.kmUntilDue) })}`
      : dayLabel;
  };

  return (
    <section className="dr-stack dr-plans-section" aria-labelledby="dr-plan-h" style={{ gap: 14 }}>
      <div>
        <h2 id="dr-plan-h" className="dr-section-title">
          {t('plansTitle')}
        </h2>
        <p className="dr-muted" style={{ marginTop: 4 }}>
          {t('plansSub')}
        </p>
      </div>
      {!data && digest$.loading ? (
        <div className="dr-stack" aria-busy="true">
          <div className="dr-card dr-health">
            <div className="dr-health-score">
              <DrSkeleton width={110} height={16} />
              <DrSkeleton width={88} height={32} />
              <DrSkeleton width="90%" height={12} />
            </div>
            <div className="dr-skel-stack">
              {[0, 1, 2, 3].map((i) => (
                <DrSkeleton key={i} width="100%" height={30} />
              ))}
            </div>
          </div>
          <div className="dr-grid-cards">
            {[0, 1].map((i) => (
              <div key={i} className="dr-card">
                <DrSkeleton width={140} height={16} />
                <DrSkeleton width="55%" height={28} />
                <DrSkeleton width="100%" height={68} />
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {!data && digest$.error ? (
        <DrEmpty
          icon={AlertCircle}
          title={t('plansFail')}
          tone="bad"
          action={
            <button type="button" className="dr-work-action" onClick={digest$.refetch}>
              {t('retry')}
            </button>
          }
        />
      ) : null}
      {data ? <FleetHealthCard health={health} /> : null}
      {data ? (
        <div className="dr-grid-cards">
          <div className="dr-card dr-down-card">
            <div className="dr-plan-head">
              <span className="dr-health-icon" aria-hidden="true">
                <Wrench size={16} strokeWidth={2} />
              </span>
              <div>
                <h3>{t('downTitle')}</h3>
                <p className="dr-small">{t('downSub')}</p>
              </div>
            </div>
            {!down.length ? (
              <DrEmpty icon={Wrench} title={t('downNone')} reason={t('downNoneSub')} />
            ) : (
              <>
                <div className="dr-plan-summary">
                  <strong className="dr-big">{count(down.length)}</strong>
                  <span className="dr-muted">{t('downBig')}</span>
                  <div className="dr-plan-pills">
                    {overdueCount > 0 ? (
                      <span className="dr-plan-pill" data-tone="bad">
                        {t('downOverdueCount', { n: count(overdueCount) })}
                      </span>
                    ) : null}
                    {soonCount > 0 ? (
                      <span className="dr-plan-pill">
                        {t('downSoonCount', { n: count(soonCount) })}
                      </span>
                    ) : null}
                  </div>
                </div>
                <ul className="dr-down-list">
                  {shownDown.map((v) => {
                    const isOver = overdueTruck(v);
                    return (
                      <li key={v.id || v.registrationNumber}>
                        <Link to={truckTo(v.registrationNumber)} className="dr-down-row">
                          <span className="dr-plate">{spacedPlate(v.registrationNumber)}</span>
                          <span className="dr-down-when" data-overdue={isOver || undefined}>
                            {when(v)}
                          </span>
                          <ChevronRight size={15} aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {down.length > DOWN_SHOWN ? (
                  <button
                    type="button"
                    className="dr-toggle"
                    aria-expanded={downOpen}
                    onClick={() => setDownOpen(!downOpen)}
                  >
                    {downOpen ? t('downShowFewer') : t('downShowAll', { n: down.length })}
                    <ChevronDown size={15} aria-hidden="true" data-open={downOpen || undefined} />
                  </button>
                ) : null}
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
