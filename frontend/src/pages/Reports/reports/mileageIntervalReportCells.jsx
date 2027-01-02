import { AlertTriangle, CheckCircle2, Clock, FileQuestion, Minus } from 'lucide-react';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';

const chip = (color) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  color,
  fontSize: 12,
  fontWeight: 500,
});

export const AlertCell = ({ alert }) => {
  const { t } = useCopy(REPORTS_COPY);
  const status = alert?.status;
  const reasons = alert?.reasons || [];
  const dataQuality = alert?.dataQuality || [];

  if (status === 'PENDING') {
    return (
      <span style={chip('#C56200')}>
        <Clock size={13} /> {t('cycOldPending')}
      </span>
    );
  }

  if (status === 'NO_GPS') {
    return <span style={{ color: '#9ca3af', fontSize: 12 }}>{t('cycOldNoGps')}</span>;
  }

  if (status === 'FLAGGED') {
    return (
      <span
        title={[...reasons, ...dataQuality].join('\n')}
        style={{ ...chip('#b91c1c'), cursor: 'help' }}
      >
        <AlertTriangle size={13} />{' '}
        {reasons.length > 1 ? t('cycOldFlags', { n: reasons.length }) : t('cycOldFlagged')}
      </span>
    );
  }

  // Odometer/OCR reading problems only — the entry needs checking, but nothing
  // says fuel or distance is suspicious.
  if (status === 'DATA_QUALITY') {
    return (
      <span title={dataQuality.join('\n')} style={{ ...chip('#6b7280'), cursor: 'help' }}>
        <FileQuestion size={13} /> {t('cycOldCheckData')}
      </span>
    );
  }

  if (status === 'OK') {
    return (
      <span style={chip('#187A32')}>
        <CheckCircle2 size={13} /> {t('ok')}
      </span>
    );
  }

  return (
    <span style={{ color: '#9ca3af' }}>
      <Minus size={13} />
    </span>
  );
};

const QUALITY_NOTE = {
  INCOMPLETE: 'cycOldQualityIncomplete',
  IMPLAUSIBLE_KMPL: 'cycOldQualityImplausible',
};

/** km/L for a cycle; cycles the averages ignore are shown muted with the reason. */
export const MileageCell = ({ value, quality }) => {
  const { t } = useCopy(REPORTS_COPY);
  const note = QUALITY_NOTE[quality] ? t(QUALITY_NOTE[quality]) : null;
  if (note) {
    return (
      <div title={note} style={{ cursor: 'help' }}>
        <div className="cell-primary" style={{ color: '#9ca3af', textDecoration: 'line-through' }}>
          {typeof value === 'number' ? value.toFixed(2) : '—'}
        </div>
        <div className="cell-secondary">{t('cycOldExcluded')}</div>
      </div>
    );
  }
  return (
    <div
      className="cell-primary"
      style={typeof value === 'number' ? { color: '#2563eb', fontWeight: 600 } : undefined}
    >
      {typeof value === 'number' ? value.toFixed(2) : '—'}
    </div>
  );
};
