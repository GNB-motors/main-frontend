import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { isDayOpen, trendLines, tripsStateLine } from './dayNumbersModel';
import { count, decimal, pct } from './drFormat';

function Figure({ value, label, tone }) {
  return (
    <div>
      <p className={`dr-big${tone ? ` dr-${tone}` : ''}`}>{value}</p>
      <p className="dr-small">{label}</p>
    </div>
  );
}

/** "The day in numbers": work and trend; one button opens both cards' details. */
export default function DayNumbers({ byId, day, isToday, loading }) {
  const { t, locale } = useCopy(DIGEST_COPY);
  const [open, setOpen] = useState(false);
  const work = byId.yesterdaysWork?.numbers || null;
  const trend = byId.trend?.numbers || null;
  const tone = (v) => (v == null ? null : v >= 0 ? 'up' : 'down');
  const say = (line) => (line ? t(line[0], line[1]) : null);

  const cards = [
    {
      key: 'work',
      title: t('workTitle'),
      ready: work,
      figures: work && (
        <>
          <Figure value={count(work.trips)} label={t('tripsStarted')} />
          <Figure value={count(work.vehicles)} label={t('trucksWorked')} />
          <Figure value={count(work.loadedKm ?? work.km)} label={t('loadedKm')} />
        </>
      ),
      details: work && [
        say(tripsStateLine(work, isToday)),
        work.emptyKm != null ? t('emptyKm', { km: count(work.emptyKm) }) : null,
        work.avgTurnaroundHours != null
          ? t('plantTime', { h: `${decimal(work.avgTurnaroundHours)} h` })
          : null,
        // A finished day counts nothing any more: a missing km there was never measured.
        work.kmPartial ? t(isToday ? 'kmPartial' : 'kmPartialDay') : null,
      ],
    },
    {
      key: 'trend',
      title: t('trendTitle'),
      ready: trend,
      // Half a day against whole days is no change: until the day is over the
      // card says what a usual day looks like.
      figures: !trend ? null : isDayOpen(trend, isToday) ? (
        <>
          <Figure value={decimal(trend.tripsPrev7Avg)} label={t('tripsUsual')} />
          <Figure value={count(trend.kmPrev7Avg)} label={t('kmUsual')} />
        </>
      ) : (
        <>
          <Figure
            value={pct(trend.tripsVsPrev7Pct)}
            label={t('tripsVs')}
            tone={tone(trend.tripsVsPrev7Pct)}
          />
          <Figure
            value={pct(trend.kmVsPrev7Pct)}
            label={t('kmVs')}
            tone={tone(trend.kmVsPrev7Pct)}
          />
        </>
      ),
      details: trend && trendLines(trend, { day, locale, isToday }).map(say),
    },
  ];

  return (
    <section className="dr-stack dr-day-numbers" aria-labelledby="dr-num-h" style={{ gap: 12 }}>
      <div className="dr-section-head">
        <h2 id="dr-num-h" className="dr-section-title">
          {t('numTitle')}
        </h2>
        <button
          type="button"
          className="dr-btn dr-btn--primary dr-btn--small dr-details-btn"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="dr-toggle-text">{open ? t('hideAll') : t('showAll')}</span>
          <ChevronDown size={15} aria-hidden="true" data-open={open || undefined} />
        </button>
      </div>
      <div className="dr-grid-cards">
        {cards.map((card) => (
          <div key={card.key} className="dr-card">
            <h3>{card.title}</h3>
            {loading && !card.ready ? <p className="dr-muted">…</p> : null}
            {!loading && !card.ready ? <p className="dr-muted">{t('notAvailable')}</p> : null}
            {card.ready ? <div className="dr-figures">{card.figures}</div> : null}
            {card.ready ? (
              <div className="dr-collapse" data-open={open || undefined} aria-hidden={!open}>
                <div className="dr-collapse-inner">
                  <ul className="dr-list dr-list--details">
                    {card.details.filter(Boolean).map((text) => (
                      <li key={text}>{text}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
