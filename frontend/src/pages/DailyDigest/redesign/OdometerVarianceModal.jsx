import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import Link from '../../../components/redesign/FleetLink';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count, momentLabel } from './drFormat';
import { spacedPlate } from './truckFilterModel';

const km = (v) => (v == null ? '—' : `${count(v)} km`);
const lessKm = (v) => (v == null ? '—' : `−${count(v)} km`);
const plusKm = (v) =>
  v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${count(Math.abs(v))} km`;

/**
 * One truck's odometer ladder for the period. Every figure is summed over the
 * same windows, so it reads top to bottom as arithmetic:
 * meter − expected = extra; extra − site moves − GPS gaps = not explained.
 * Focus moves into the dialog on open and back to the row that opened it.
 */
export default function OdometerVarianceModal({ row, onClose }) {
  const { t, locale } = useCopy(DIGEST_COPY);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener && typeof opener.focus === 'function') opener.focus();
    };
  }, []);

  const plate = row.registrationNumber;
  const truckTo = `/vehicles/${encodeURIComponent(plate)}`;
  const from = momentLabel(row.coveredFrom, locale);
  const to = momentLabel(row.coveredTo, locale);

  return (
    <div
      className="dr-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dr-odo-modal-title"
      >
        <div className="dr-modal-head">
          <div>
            <h3 id="dr-odo-modal-title" className="dr-modal-title">
              {spacedPlate(plate)} · {t('varianceHead')}
            </h3>
            {from && to ? <p className="dr-modal-sub">{`${from} → ${to}`}</p> : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="dr-modal-close"
            onClick={onClose}
            aria-label={t('vmClose')}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <dl className="dr-modal-facts">
          <div>
            <dt>{t('vmOdo')}</dt>
            <dd>{km(row.odometerKm)}</dd>
          </div>
          <div>
            <dt>{t('vmRoad')}</dt>
            <dd>{km(row.groundKm)}</dd>
          </div>
          <div>
            <dt>{t('vmExpected')}</dt>
            <dd>{km(row.expectedOdoKm)}</dd>
          </div>
          <div className="dr-modal-fact-sum">
            <dt>{t('vmExtra')}</dt>
            <dd>{plusKm(row.calibrationGapKm)}</dd>
          </div>
          <div>
            <dt>{t('vmSite')}</dt>
            <dd>{lessKm(row.siteAllowanceKm)}</dd>
          </div>
          <div>
            <dt>{t('vmGps')}</dt>
            <dd>{lessKm(row.gpsGapKm)}</dd>
          </div>
          <div className="dr-modal-fact-sum" data-tone="bad">
            <dt>{t('vmUnexplained')}</dt>
            <dd>{plusKm(row.unexplainedKm)}</dd>
          </div>
        </dl>

        <p className="dr-small">
          {t('vmReadings', {
            n: count(row.windows - row.windowsWithoutExplanation),
            m: count(row.unexplainedWindows),
          })}
          {row.windowsWithoutExplanation > 0
            ? ` ${t('vmUnchecked', { n: count(row.windowsWithoutExplanation) })}`
            : ''}
        </p>

        <div className="dr-modal-actions">
          <Link to={`${truckTo}?tab=fuel`} className="dr-btn dr-btn--small">
            {t('vmFuel')}
          </Link>
          <Link to={`${truckTo}?tab=telemetry`} className="dr-btn dr-btn--small">
            {t('vmTelemetry')}
          </Link>
          <Link to={`${truckTo}?tab=trips`} className="dr-btn dr-btn--small">
            {t('vmTrips')}
          </Link>
          <Link to={truckTo} className="dr-btn dr-btn--small">
            {t('vmTruck')} →
          </Link>
        </div>
      </div>
    </div>
  );
}
