import { useEffect } from 'react';
import PlaceRouteSkeletons from './PlaceRouteSkeletons.jsx';
import { ArrowLeft, ArrowUpRight, Clock3, Route } from 'lucide-react';
import { Link } from 'react-router-dom';
import useApi from '../../hooks/useApi.js';
import PlaceIntelligenceService from '../PlaceHub/intelligence/PlaceIntelligenceService.js';
import { kmLabel, minutesLabel } from '../PlaceHub/intelligence/model/unitLabels.js';
import RouteRunHistory from './RouteRunHistory.jsx';

const NO_RUNS = [];

/** Delivery and movement IDs use their own APIs; no ID is reinterpreted across stores. */
export default function TrackRouteDetailPanel({
  id,
  kind = 'movement',
  showSap = false,
  leg,
  focus,
  onDetail,
  onClose,
  docked = false,
}) {
  const delivery = kind === 'delivery';
  const query = useApi(
    (signal) =>
      delivery
        ? PlaceIntelligenceService.getDeliveryLeg(id, { signal })
        : PlaceIntelligenceService.getLeg(id, { signal }),
    [id, kind, showSap],
    { enabled: Boolean(id), scopeKey: `${kind}:${id}` },
  );
  const detail = String(query.data?._id) === String(id) ? query.data : null;
  useEffect(() => {
    onDetail?.(detail);
    return () => onDetail?.(null);
  }, [detail, onDetail]);
  if (!id) return null;
  const route =
    detail && delivery
      ? {
          ...leg,
          ...detail,
          stats: { km: detail.km, minutes: detail.minutes },
          path: detail.path || leg?.path,
        }
      : detail || leg;
  const runs = (delivery ? detail?.samples : detail?.traversals) || NO_RUNS;
  const count = delivery ? (detail?.n ?? leg?.n) : (detail?.count ?? leg?.traversals);
  const names = leg?.title?.split(' → ') || [];
  const source = focus?.source || route?.path?.source;
  const roadLabel =
    source === 'DRIVEN'
      ? 'Driven by your trucks'
      : source === 'ENGINE'
        ? 'Estimated road path'
        : 'Road path unavailable';
  return (
    <section
      role="dialog"
      aria-label="Route detail"
      className={docked ? 'lt-route-detail railview' : 'lt-route-detail lt-route-detail--floating'}
    >
      <div className="lt-route-detail-nav">
        <button type="button" onClick={onClose} className="lt-route-back">
          <ArrowLeft size={16} aria-hidden="true" />
          All routes
        </button>
        <span>{delivery ? 'Delivery route' : 'Movement leg'}</span>
      </div>
      <div className="lt-route-detail-scroll">
        <div className="lt-route-hero">
          <span className={`lt-route-evidence ${source === 'DRIVEN' ? 'is-driven' : ''}`}>
            <Route size={13} aria-hidden="true" />
            {source === 'DRIVEN'
              ? 'Driven route'
              : source === 'ENGINE'
                ? 'Estimated route'
                : delivery
                  ? count === 0
                    ? 'Configured route'
                    : 'Delivery route'
                  : 'Learned route'}
          </span>
          <div className="lt-route-endpoints" aria-label="Route start and end">
            <div className="lt-route-endpoint">
              <span className="lt-route-letter is-start">A</span>
              <div>
                <small>{delivery ? 'PICKUP' : 'START'}</small>
                <h3>{focus?.start?.name || names[0] || 'Start place'}</h3>
              </div>
            </div>
            <div className="lt-route-endpoint">
              <span className="lt-route-letter is-end">B</span>
              <div>
                <small>{delivery ? 'DROP' : 'END'}</small>
                <h3>{focus?.end?.name || names[1] || 'End place'}</h3>
              </div>
            </div>
          </div>
        </div>
        {route ? (
          <div className="lt-route-summary">
            <div className="lt-route-section-heading">
              <h4>Typical journey</h4>
              <span>{delivery ? 'Based on recorded trips' : 'Based on recorded movements'}</span>
            </div>
            <dl className="lt-route-metrics">
              <div>
                <dt>
                  <Route size={14} aria-hidden="true" />
                  Usual distance
                </dt>
                <dd>{kmLabel(route.stats?.km?.p50)}</dd>
              </div>
              <div>
                <dt>
                  <Clock3 size={14} aria-hidden="true" />
                  Usual time
                </dt>
                <dd>{minutesLabel(route.stats?.minutes?.p50)}</dd>
              </div>
            </dl>
            <dl className="lt-route-secondary-stats">
              <div>
                <dt>{delivery ? 'Trips' : 'Movement passes'}</dt>
                <dd>{count ?? '—'}</dd>
              </div>
              <div>
                <dt title="90% of recorded journeys finished within this time">
                  Longer journey time
                </dt>
                <dd>{minutesLabel(route.stats?.minutes?.p90)}</dd>
              </div>
            </dl>
            <p className="lt-route-time-note">Times are door to door, stops included.</p>
            <div className="lt-route-road-note">
              <span className="lt-route-road-dot" />
              <div>
                <strong>{roadLabel}</strong>
                <span>
                  {source === 'DRIVEN' || source === 'ENGINE'
                    ? `${kmLabel(route.path?.km)} mapped road distance`
                    : 'Only known start and end places are shown.'}
                </span>
              </div>
            </div>
          </div>
        ) : null}
        {delivery && route ? (
          <section
            className="lt-route-summary lt-route-agreement"
            aria-label={showSap ? 'Customer-agreed distance' : 'Delivery route settings'}
          >
            {showSap ? (
              <>
                <div className="lt-route-section-heading">
                  <h4>Customer-agreed distance</h4>
                  <span className={`lt-route-agreement-status${route.sap ? ' is-set' : ''}`}>
                    {route.sap ? 'Saved' : 'Not set'}
                  </span>
                </div>
                <p className="lt-route-agreement-help">
                  The distance agreed with your customer for this route.
                </p>
                {route.sap ? (
                  <div className="lt-route-agreement-value">
                    <strong>{kmLabel(route.sap.sapKm)}</strong>
                    <span>{route.sap.basis === 'ROUND_TRIP' ? 'Round trip' : 'One way'}</span>
                  </div>
                ) : (
                  <p className="lt-route-agreement-empty">
                    No agreed distance has been saved for this route.
                  </p>
                )}
              </>
            ) : null}
            <Link
              className="lt-route-settings-link"
              to={`/place-hub?tab=routes&routeView=deliveries&delivery=${id}`}
            >
              {showSap
                ? route.sap
                  ? 'Manage agreed distance'
                  : 'Set agreed distance'
                : 'Manage delivery route'}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </section>
        ) : null}
        {query.loading ? (
          !detail ? (
            <div className="lt-route-history" aria-busy="true">
              <PlaceRouteSkeletons kind="route" count={3} label="Loading route details" />
            </div>
          ) : null
        ) : null}
        {query.error ? (
          <div className="lt-route-feedback" role="alert">
            <p>Could not load route details.</p>
            <button type="button" className="ph-btn ph-btn--sm" onClick={query.refetch}>
              Retry route details
            </button>
          </div>
        ) : null}
        {detail ? (
          <RouteRunHistory
            key={`${kind}:${id}`}
            runs={runs}
            count={Number.isFinite(count) ? count : null}
            delivery={delivery}
          />
        ) : null}
      </div>
    </section>
  );
}
