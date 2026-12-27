import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Gauge } from 'lucide-react';
import useApi from '../../../hooks/useApi';
import FleetDataService from '../../../services/FleetDataService';
import apiMemo from '../../../utils/apiMemo';
import { istDayString } from '../../../utils/dateUtils';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { DrEmpty, DrSkeleton } from './DrState';
import { count } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';
import variancePeriod from './odometerVariancePeriod';
import OdometerVarianceModal from './OdometerVarianceModal';

const SHOWN = 5;

/**
 * Trucks whose meter ran further than the road explains over the 14 IST days
 * ending with the picked day. One read for the whole fleet (filtered to the
 * picked trucks here), kept in the tab's memory so a revisit asks nothing;
 * Refresh asks the server again.
 */
export default function OdometerVarianceCard({ day, picked = [], refreshTick = 0 }) {
  const { t } = useCopy(DIGEST_COPY);
  const [dialog, setDialog] = useState(null); // { kind: 'detail', row } | null
  const period = variancePeriod(day);
  const variance$ = useApi(
    (signal) =>
      FleetDataService.getFleetOdometerVariance({ from: period.from, to: period.to }, signal),
    [period?.from],
    {
      enabled: Boolean(period),
      scopeKey: day,
      cacheKey: `odo-variance:${day}`,
      cacheMs: apiMemo.ttlFor(day, istDayString(new Date())),
    },
  );

  // A Refresh click must reach the server; the cached answer serves revisits only.
  const refetchRef = useRef(variance$.refetch);
  refetchRef.current = variance$.refetch;
  useEffect(() => {
    if (refreshTick > 0) refetchRef.current();
  }, [refreshTick]);

  const data = variance$.data;
  const rows = keepPicked(data?.rows || [], picked, (r) => r.registrationNumber);
  // A meter that stands still while the truck drives shows no extra km either,
  // so it has to be said: its km are worth nothing.
  const dead = keepPicked(data?.metersNotWorking || [], picked, (plate) => plate);

  return (
    <div className="dr-card">
      <h3>{t('varianceHead')}</h3>
      <p className="dr-small">{t('varianceSub')}</p>

      {!data && variance$.loading ? (
        <div className="dr-skel-stack" aria-busy="true" aria-label={t('varianceHead')}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="dr-driver-skel">
              <DrSkeleton width="44%" height={14} />
              <DrSkeleton width="30%" height={12} />
              <DrSkeleton width={40} height={14} />
            </div>
          ))}
        </div>
      ) : null}

      {!data && !variance$.loading && variance$.error ? (
        <DrEmpty
          icon={AlertCircle}
          title={t('varianceFail')}
          tone="bad"
          action={
            <button type="button" className="dr-work-action" onClick={variance$.refetch}>
              {t('retry')}
            </button>
          }
        />
      ) : null}

      {data && !rows.length && !dead.length ? (
        <DrEmpty
          icon={Gauge}
          title={data.vehiclesWithWindows ? t('varianceNone') : t('varianceNoData')}
        />
      ) : null}

      {rows.length ? (
        <ul className="dr-list">
          {rows.slice(0, SHOWN).map((r) => (
            <li key={r.registrationNumber}>
              <button
                type="button"
                className="dr-row-btn"
                onClick={() => setDialog({ kind: 'detail', row: r })}
              >
                <span className="dr-plate">{spacedPlate(r.registrationNumber)}</span>
                <span className="dr-small">
                  {t('varianceRowSub', { x: count(r.unexplainedKm), km: count(r.odometerKm) })}
                </span>
                <strong>{`+${count(r.unexplainedKm)} km`}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {dead.length ? (
        <p className="dr-small">
          {t('varianceDead', {
            list: [
              ...dead.slice(0, SHOWN).map(spacedPlate),
              ...(dead.length > SHOWN ? [t('more', { n: dead.length - SHOWN })] : []),
            ].join(', '),
          })}
        </p>
      ) : null}

      {data?.truncated ? <p className="dr-small">{t('varianceTruncated')}</p> : null}

      {dialog?.kind === 'detail' ? (
        <OdometerVarianceModal row={dialog.row} onClose={() => setDialog(null)} />
      ) : null}
    </div>
  );
}
