import { useState } from 'react';
import { Link } from 'react-router-dom';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import FuelWeekChart from './FuelWeekChart';
import OdometerVarianceModal from './OdometerVarianceModal';

function People({ title, items, emptyText, onSelect }) {
  const { t } = useCopy(DIGEST_COPY);
  return (
    <div className="dr-card">
      <h3>{title}</h3>
      {!items.length ? (
        <p className="dr-muted">{emptyText || t('driversNone')}</p>
      ) : (
        <ul className="dr-list">
          {items.slice(0, 5).map((s) => (
            <li key={s.id || s.name}>
              {onSelect ? (
                <button type="button" className="dr-row-btn" onClick={() => onSelect(s)}>
                  <span className="dr-plate">{s.name || s.label || s.id}</span>
                  {s.headline || s.grade ? (
                    <span className="dr-small">{s.headline || s.grade}</span>
                  ) : null}
                  {s.score != null ? <strong>{s.score}</strong> : null}
                </button>
              ) : (
                <>
                  <Link to={s.to || '/intelligence?tab=drivers'} className="dr-plate">
                    {s.name || s.label || s.id}
                  </Link>
                  {s.headline || s.grade ? (
                    <span className="dr-small">{s.headline || s.grade}</span>
                  ) : null}
                  {s.score != null ? <strong>{s.score}</strong> : null}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "Running, fuel and drivers": fuel for 7 days, odometer variance, who needs a word. */
export default function RunningSection({
  fuelTrend,
  selectedDay,
  odometerVariance = [],
  needsWord,
}) {
  const { t } = useCopy(DIGEST_COPY);
  const [selectedVariance, setSelectedVariance] = useState(null);
  const days = Array.isArray(fuelTrend) ? fuelTrend : [];

  return (
    <section className="dr-stack" aria-labelledby="dr-run-h" style={{ gap: 14 }}>
      <h2 id="dr-run-h" className="dr-section-title">
        {t('runTitle')}
      </h2>
      <div className="dr-grid-cards">
        <FuelWeekChart days={days} selectedDay={selectedDay} />

        <People
          title={t('varianceHead')}
          items={odometerVariance}
          emptyText={t('varianceNone')}
          onSelect={setSelectedVariance}
        />
        <People title={t('wordHead')} items={needsWord} />
      </div>
      <OdometerVarianceModal item={selectedVariance} onClose={() => setSelectedVariance(null)} />
    </section>
  );
}
