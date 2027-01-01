import { OverviewCardSkeleton } from './overview/OverviewSkeleton';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import useApi from '../../../hooks/useApi';
import FleetDataService from '../../../services/FleetDataService';
import { fleetViewService } from '../../../services/fleetViewService';
import { timeAgo } from '../../../utils/formatters';
import { viewOf } from '../../../utils/liveView';
import { trackLink } from '../../../utils/redesign/links';
import TruckActivityStrip from './overview/TruckActivityStrip';
import {
  DistanceCard,
  ServiceCard,
  DriverCard,
  DocumentsCard,
  FuelCard,
} from './overview/ReferenceOverviewCards';
import { distanceSeries, monthWindow } from './overview/referenceOverviewModel';
import { locationOf } from '../vehicleHeaderModel';
import './overview/referenceOverview.css';

const OverviewRouteMap = lazy(() => import('./overview/OverviewRouteMap'));

/** Card structure and measurements follow Vehicle Detail Sections.html. */
export default function OverviewPanel({
  reg,
  health,
  livePosition,
  prediction,
  documents,
  assignedDriver,
  fleetMaster,
  ialert,
  signals,
  overview: sharedOverview,
  onGoTab,
}) {
  const [range] = useState(() => monthWindow());
  const overview = useApi((signal) => FleetDataService.getVehicleOverview(reg, signal), [reg], {
    enabled: Boolean(reg) && !sharedOverview,
    scopeKey: reg,
    dedupeKey: `vehicle-overview:${reg}`,
  });
  const overviewData = sharedOverview ?? overview.data;
  const track = useApi(
    (signal) => fleetViewService.getVehicleTrack(reg, { ...range, signal }),
    [reg, range.from, range.to],
    { enabled: Boolean(reg), scopeKey: reg },
  );
  const series = useMemo(
    () => distanceSeries(overviewData, track.data),
    [overviewData, track.data],
  );
  const view = viewOf(livePosition);
  const location = locationOf(livePosition) || 'Location not reported';
  const motion = {
    stopped: 'Parked',
    moving: 'Moving',
    idling: 'Idling',
    offline: 'Last known position',
  }[view.status];

  return (
    <PanelErrorBoundary name="vehicle-overview">
      <div className="vdo-overview">
        <div className="vdo-content">
          <TruckActivityStrip vehicle={reg} stops={track.data?.stops} />
          <div className="vdo-top-row">
            <DistanceCard
              series={series}
              prediction={prediction}
              overview={overviewData}
              loading={overview.loading || track.loading}
              signals={signals}
            />
            {track.loading && !track.data ? (
              <OverviewCardSkeleton className="vdo-location" map />
            ) : (
              <section className="vdo-card vdo-location">
                <div className="vdo-location-head">
                  <div>
                    <h3>{location}</h3>
                    <p>
                      {[
                        motion,
                        view.ignition != null ? `ignition ${view.ignition ? 'on' : 'off'}` : null,
                        view.lastFixAt ? timeAgo(view.lastFixAt) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <Link className="vdo-link" to={trackLink({ reg, ...range })}>
                    Open in tracking →
                  </Link>
                </div>
                <div className="vdo-map">
                  <div className="vdo-map-canvas">
                    <Suspense fallback={<p className="vdo-map-notice">Loading map…</p>}>
                      <OverviewRouteMap
                        track={track.data}
                        livePosition={livePosition}
                        status={view.status}
                      />
                    </Suspense>
                  </div>
                  <div className="vdo-map-legend">
                    <span>
                      <i className="vdo-map-key vdo-map-key--route" />
                      Recorded road
                    </span>
                    <span>
                      <i className="vdo-map-key vdo-map-key--stops" />
                      Long stops
                    </span>
                    <span className="vdo-map-clusters">The number counts stops within 2 km</span>
                  </div>
                </div>
              </section>
            )}
          </div>
          <div className="vdo-card-grid">
            {overview.loading && !overviewData ? (
              <OverviewCardSkeleton />
            ) : (
              <ServiceCard
                prediction={prediction}
                health={health}
                signals={signals}
                onGoTab={onGoTab}
              />
            )}
            <DriverCard driver={assignedDriver} />
            <DocumentsCard documents={documents} onGoTab={onGoTab} />
            {overview.loading && !overviewData ? (
              <OverviewCardSkeleton />
            ) : (
              <FuelCard
                overview={overviewData}
                health={health}
                fleetMaster={fleetMaster}
                ialert={ialert}
                signals={signals}
                onGoTab={onGoTab}
              />
            )}
          </div>
        </div>
      </div>
    </PanelErrorBoundary>
  );
}
