import { Link } from 'react-router-dom';
import { Award, MessageSquareWarning } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { DrEmpty, DrSkeleton } from './DrState';
import FuelWeekChart from './FuelWeekChart';
import OdometerVarianceCard from './OdometerVarianceCard';

function People({ title, items, icon: Icon, emptyReason, loading }) {
  const { t } = useCopy(DIGEST_COPY);
  return (
    <div className="dr-card">
      <h3>{title}</h3>
      {loading && !items.length ? (
        <div className="dr-skel-stack" aria-busy="true" aria-label={title}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="dr-driver-skel">
              <DrSkeleton width="44%" height={14} />
              <DrSkeleton width="30%" height={12} />
              <DrSkeleton width={28} height={14} />
            </div>
          ))}
        </div>
      ) : !items.length ? (
        <DrEmpty icon={Icon} title={t('driversNone')} reason={emptyReason} />
      ) : (
        <ul className="dr-list">
          {items.slice(0, 5).map((s) => (
            <li key={s.id || s.name}>
              <Link to={s.to || '/intelligence?tab=drivers'} className="dr-plate">
                {s.name || s.label || s.id}
              </Link>
              {s.headline || s.grade ? (
                <span className="dr-small">{s.headline || s.grade}</span>
              ) : null}
              {s.score != null ? <strong>{s.score}</strong> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * "Running, fuel and drivers": fuel for 7 days, who drove well, who needs a
 * word, and whose odometer ran further than the road explains.
 */
export default function RunningSection({
  fuelTrend,
  // driversLoading = false,
  selectedDay,
  // goodDrivers,
  // needsWord,
  picked = [],
  refreshTick = 0,
}) {
  const { t } = useCopy(DIGEST_COPY);
  const days = Array.isArray(fuelTrend) ? fuelTrend : [];

  return (
    <section className="dr-stack dr-running-section" aria-labelledby="dr-run-h" style={{ gap: 14 }}>
      <h2 id="dr-run-h" className="dr-section-title">
        {t('runTitle')}
      </h2>
      <div className="dr-grid-cards">
        <FuelWeekChart days={days} selectedDay={selectedDay} />

        {/* Temporarily hidden until the backend driver scores are ready.
        <People
          title={t('goodHead')}
          items={goodDrivers}
          icon={Award}
          emptyReason={t('goodEmptyPurpose')}
          loading={driversLoading}
        />
        <People
          title={t('wordHead')}
          items={needsWord}
          icon={MessageSquareWarning}
          emptyReason={t('wordEmptyPurpose')}
          loading={driversLoading}
        />
        */}
        <OdometerVarianceCard day={selectedDay} picked={picked} refreshTick={refreshTick} />
      </div>
    </section>
  );
}
