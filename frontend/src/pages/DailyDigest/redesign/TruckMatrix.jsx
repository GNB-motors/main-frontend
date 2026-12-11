import { Link } from 'react-router-dom';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { MATRIX_STATUSES, truckMatrix } from './digestRedesignModel';
import { count } from './drFormat';
import { plateKey, spacedPlate } from './truckFilterModel';

/**
 * Every truck as one box, coloured by its live status (the app's vehicle
 * status colours). With a truck filter on, the trucks not picked are dimmed.
 */
export default function TruckMatrix({ vehicles, picked }) {
  const { t } = useCopy(DIGEST_COPY);
  const { boxes, counts } = truckMatrix(vehicles);
  if (!boxes.length) return null;
  const pickedSet = new Set(picked);

  return (
    <div className="dr-matrix-wrap">
      <ul className="dr-matrix-legend">
        {MATRIX_STATUSES.map((s) => (
          <li key={s}>
            <span className="dr-matrix-key" data-status={s} aria-hidden="true" />
            {t(`m_${s}`)} <strong>{count(counts[s])}</strong>
          </li>
        ))}
      </ul>
      <div className="dr-matrix">
        {boxes.map((b) => (
          <Link
            key={b.reg}
            to={`/vehicles/${encodeURIComponent(b.reg)}`}
            className="dr-matrix-box"
            data-status={b.status}
            data-dim={picked.length && !pickedSet.has(plateKey(b.reg)) ? true : undefined}
            title={`${spacedPlate(b.reg)} · ${t(`m_${b.status}`)}`}
            aria-label={`${spacedPlate(b.reg)} · ${t(`m_${b.status}`)}`}
          />
        ))}
      </div>
      <p className="dr-small">{t('mSub')}</p>
    </div>
  );
}
