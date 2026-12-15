import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Clock, MapPinned, Radio, WifiOff } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { DrEmpty } from './DrState';
import { count } from './drFormat';
import { keepPicked, plateKey } from './truckFilterModel';
import TruckMatrix, { TruckPlates } from './TruckMatrix';

export default function TrucksCard({
  groups,
  health,
  vehicles,
  picked,
  loading,
  liveError = false,
  onRetryLive = null,
}) {
  const { t } = useCopy(DIGEST_COPY);
  const stuck = keepPicked(groups.stuck, picked);
  const neverByPlate = new Map(groups.neverReported.map((truck) => [plateKey(truck.reg), truck]));
  for (const vehicle of vehicles || []) {
    if (vehicle.neverReported && vehicle.plate) {
      neverByPlate.set(plateKey(vehicle.plate), { reg: vehicle.plate });
    }
  }
  const never = keepPicked([...neverByPlate.values()], picked);
  const feeds = Math.max(groups.feeds.length, health.vendorFeedsFailing || 0);
  const hasChecks = stuck.length > 0 || never.length > 0 || feeds > 0;
  const hasVehicles = Array.isArray(vehicles) && vehicles.length > 0;

  return (
    <section className="dr-card dr-work-card dr-live-trucks" aria-labelledby="dr-trk-h">
      <div className="dr-card-head">
        <div>
          <h2 id="dr-trk-h">{t('trkTitle')}</h2>
          <p className="dr-muted">{t('trkIntro')}</p>
        </div>
        <Link to="/live-tracking" className="dr-work-action">
          <MapPinned size={14} aria-hidden="true" />
          {t('liveMap')}
        </Link>
      </div>
      <TruckMatrix
        vehicles={vehicles}
        picked={picked}
        loading={loading}
        error={liveError}
        onRetry={onRetryLive}
      />
      {hasChecks ? (
        <div className="dr-truck-checks">
          <h3>{t('trkChecks')}</h3>
          <div className="dr-truck-checks-grid">
            {stuck.length ? (
              <div className="dr-truck-check">
                <h4>
                  <Clock size={14} aria-hidden="true" />
                  {t('gStuck', { n: count(picked.length ? stuck.length : groups.stuckCount) })}
                </h4>
                <p className="dr-small">{t('gStuckL')}</p>
                <TruckPlates items={stuck} />
              </div>
            ) : null}
            {never.length ? (
              <div className="dr-truck-check">
                <h4>
                  <Radio size={14} aria-hidden="true" />
                  {t('gNever', { n: count(never.length) })}
                </h4>
                <p className="dr-small">{t('gNeverL')}</p>
                <TruckPlates items={never} />
              </div>
            ) : null}
            {feeds > 0 ? (
              <div className="dr-truck-check">
                <h4>
                  <WifiOff size={14} aria-hidden="true" />
                  {t('gFeed', { n: count(feeds) })}
                </h4>
                <p className="dr-small">{t('wAccountsL')}</p>
                <Link to="/settings/fleetedge-accounts" className="dr-work-action">
                  {t('wOpenAccounts')}
                  <ChevronRight size={14} aria-hidden="true" />
                </Link>
                {groups.feeds.some((feed) => feed.failedPulls != null || feed.reason) ? (
                  <details className="dr-truck-feed-details">
                    <summary>{t('trkConnectionDetails')}</summary>
                    {groups.feeds.map((feed) => (
                      <p key={feed.key} className="dr-small">
                        {[
                          feed.failedPulls != null
                            ? t('gFeedL', { n: count(feed.failedPulls) })
                            : null,
                          feed.reason,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    ))}
                  </details>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : !loading && hasVehicles ? (
        <DrEmpty icon={CheckCircle2} title={t('trkAllGood')} tone="good" />
      ) : null}
    </section>
  );
}
