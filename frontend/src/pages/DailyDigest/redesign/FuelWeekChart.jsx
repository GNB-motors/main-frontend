import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count } from './drFormat';

/** "Tue 2" in the app language (digits stay 0–9). */
function dayTick(day, locale) {
  const date = new Date(`${day}T12:00:00+05:30`);
  if (!Number.isFinite(+date)) return { weekday: '', date: day };
  const weekday = new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(date);
  return { weekday, date: Number(day.slice(8)) };
}

/**
 * How many of the fleet's trucks the litres come from. null when the server
 * sent no count (or no truck sent a reading), then no number is claimed.
 */
function fuelTrucks(days) {
  const total = Math.max(0, ...days.map((d) => d.fleetTrucks ?? 0));
  const m = Math.max(0, ...days.map((d) => d.windowTrucks ?? 0));
  return m > 0 && total >= m ? { m: count(m), total: count(total) } : null;
}

/**
 * Diesel the engines burned each day for the 7 days ending on the picked day:
 * the litres over every bar, the week's total and daily average on top, the
 * picked day in the darker blue, and a day without readings marked as such.
 */
export default function FuelWeekChart({ days, selectedDay }) {
  const { t, locale } = useCopy(DIGEST_COPY);
  const known = days.filter((d) => d.litres != null);
  const total = known.reduce((sum, d) => sum + d.litres, 0);
  const trucks = fuelTrucks(days);
  const peak = Math.max(0, ...known.map((d) => d.litres));

  return (
    <div className="dr-card">
      <div>
        <h3>{t('fuel7Title')}</h3>
        <p className="dr-muted">{trucks ? t('fuel7Sub', trucks) : t('fuel7SubAll')}</p>
      </div>
      {!known.length ? (
        <p className="dr-muted">{t('fuel7None')}</p>
      ) : (
        <>
          <p className="dr-fuel7-total">
            <strong className="dr-big">{count(total)} L</strong>
            <span className="dr-small">
              {t('fuel7Avg', { avg: count(total / known.length), n: known.length })}
            </span>
          </p>
          <div
            className="dr-fuel7"
            role="img"
            aria-label={days
              .map((d) => `${d.day}: ${d.litres == null ? '—' : `${count(d.litres)} L`}`)
              .join(', ')}
          >
            {days.map((d) => {
              const tick = dayTick(d.day, locale);
              const on = d.day === selectedDay;
              return (
                <div key={d.day} className="dr-fuel7-col" data-on={on || undefined}>
                  <span className="dr-fuel7-value">
                    {d.litres == null ? t('noData') : count(d.litres)}
                  </span>
                  <span className="dr-fuel7-track">
                    {d.litres == null ? (
                      <span className="dr-fuel7-bar" data-gap />
                    ) : (
                      <span
                        className="dr-fuel7-bar"
                        style={{
                          height: `${peak > 0 ? Math.max(4, (d.litres / peak) * 100) : 0}%`,
                        }}
                      />
                    )}
                  </span>
                  <span className="dr-fuel7-day">
                    {tick.weekday}
                    <strong>{tick.date}</strong>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
