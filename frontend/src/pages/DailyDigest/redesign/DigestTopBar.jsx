import { CalendarDays, ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import { shiftDay } from '../fleetOverviewModel';
import DIGEST_COPY from './copy';
import TruckFilter from './TruckFilter';
import { dayLabel, momentLabel } from './drFormat';
import { spacedPlate } from './truckFilterModel';

/**
 * Title and the day's line on the left; truck filter, day and Refresh on the
 * right — the app's page header (db-date / db-button are the app's own controls).
 */
export default function DigestTopBar({
  date,
  today,
  onDateChange,
  onRefresh,
  refreshing,
  generatedAt,
  headline,
  trucks,
  picked,
  onPick,
}) {
  const { t, lang, locale } = useCopy(DIGEST_COPY);
  const made = momentLabel(generatedAt, locale);

  return (
    <section className="dr-stack" style={{ gap: 12 }}>
      <header className="dr-head">
        <div className="dr-head-text">
          <h1>{t('title')}</h1>
          <p className="dr-headline">
            <strong className="dr-head-day">{dayLabel(date, locale)}</strong>
            {' · '}
            {lang === 'en' && headline ? headline : t('headline')}
            {made ? <span className="dr-head-meta"> {t('made', { time: made })}</span> : null}
          </p>
        </div>
        <div className="dr-head-actions">
          <TruckFilter options={trucks} picked={picked} onChange={onPick} />
          <div className="db-date">
            <button
              type="button"
              aria-label={t('prevDay')}
              onClick={() => onDateChange(shiftDay(date, -1))}
            >
              <ChevronLeft size={16} />
            </button>
            <label>
              <CalendarDays size={15} aria-hidden="true" />
              <input
                type="date"
                aria-label={t('pickDate')}
                value={date}
                max={today}
                onChange={(e) => {
                  if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && e.target.value <= today)
                    onDateChange(e.target.value);
                }}
              />
            </label>
            <button
              type="button"
              aria-label={t('nextDay')}
              disabled={date >= today}
              onClick={() => onDateChange(shiftDay(date, 1))}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          {date !== today ? (
            <button type="button" className="db-button" onClick={() => onDateChange(today)}>
              {t('today')}
            </button>
          ) : null}
          <button
            type="button"
            className="db-button db-button--primary"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>{refreshing ? t('refreshing') : t('refresh')}</span>
          </button>
        </div>
      </header>

      {picked.length ? (
        <div className="dr-filter-strip">
          <strong>{t('fShowing', { n: picked.length, total: trucks.length })}</strong>
          {picked.map((reg) => (
            <span key={reg} className="dr-filter-chip">
              {spacedPlate(reg)}
              <button
                type="button"
                aria-label={`${t('fRemove')} ${spacedPlate(reg)}`}
                onClick={() => onPick(picked.filter((r) => r !== reg))}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </span>
          ))}
          <button type="button" className="dr-link" onClick={() => onPick([])}>
            {t('fShowAll')}
          </button>
          <span className="dr-filter-note">{t('fNote')}</span>
        </div>
      ) : null}
    </section>
  );
}
