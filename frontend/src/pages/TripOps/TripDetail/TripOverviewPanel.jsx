import AutoTripReplay from '../../AutoTrips/AutoTripReplay';
import AutoTripTimeline from '../../AutoTrips/AutoTripTimeline';
import TripMeasurement from '../../AutoTrips/TripMeasurement';
import TripFuelCard from '../../AutoTrips/TripFuelCard';
import TripIdlingCard from '../../AutoTrips/TripIdlingCard';
import TripDeviationsCard from '../../AutoTrips/TripDeviationsCard';
import RouteSapCard from '../../Sap/RouteSapCard';
import TripCostCard from '../../AutoTrips/TripCostCard';
import { getUserRole } from '../../../utils/session';
import { detourSegments } from '../../AutoTrips/tripDeviations';
import TripFactsStrip from './TripFactsStrip';
import TripSummaryCard from './TripSummaryCard';

/**
 * The Overview tab: everything the trip page showed before the redesign — the
 * measured numbers, the replay map and timeline, the trip details, fuel, the
 * SAP lane and route deviations. The Trip cost card (running cost + tolls)
 * stays until the trip's P&L actually answers: then the P&L on the Costs & P&L
 * tab replaces it (handoff decision D6), so a trip never shows two cost cards
 * with different fuel figures, and never loses the one that works today.
 */
export default function TripOverviewPanel({
  id,
  trip,
  dest,
  open,
  lastDrop,
  nextLine,
  onRetry,
  replay,
  timeline,
  tolls,
  fuel,
  idling,
  deviations,
  showTripCost = true,
}) {
  return (
    <>
      <TripMeasurement measurement={trip.measurement} tripId={id} />
      <TripFactsStrip
        trip={trip}
        dest={dest}
        open={open}
        lastDrop={lastDrop}
        nextLine={nextLine}
        onRetry={onRetry}
      />
      <div className="atx-replay-scope" role="group" aria-label="Replay scope">
        {[
          ['DELIVERY', 'Loaded trip'],
          ['JOURNEY', 'Include empty return'],
        ].map(([scope, label]) => (
          <button
            key={scope}
            type="button"
            className={`atx-tool${replay.scope === scope ? ' is-active' : ''}`}
            aria-pressed={replay.scope === scope}
            onClick={() => replay.setScope(scope)}
          >
            {label}
          </button>
        ))}
        <span>Loaded trip: plant departure to last drop. Return travel is separate.</span>
      </div>
      <div className="atx-detail-main">
        <div className="atx-detail-map">
          <div className="atx-card atx-card--clip">
            <AutoTripReplay
              ref={replay.ref}
              trip={trip}
              track={replay.track}
              roadTrail={replay.roadTrail}
              detours={detourSegments(replay.track?.points, deviations.records)}
              tolls={tolls}
              fuelIncidents={replay.fuelIncidents}
              loading={replay.loading}
              error={replay.error}
              autoPlay={replay.autoPlay}
            />
          </div>
        </div>
        <div className="atx-detail-tl">
          <AutoTripTimeline
            plan={timeline.plan}
            canEdit={timeline.canEdit}
            busy={timeline.busy}
            playable={timeline.playable}
            onPlay={timeline.onPlay}
            onSetDrop={timeline.onSetDrop}
          />
        </div>
      </div>
      <div className="atx-detail-more">
        <TripSummaryCard trip={trip} dest={dest} open={open} tolls={tolls} />
        <div className="atx-detail-side">
          <TripFuelCard
            summary={fuel.summary}
            measurement={trip.measurement}
            loading={fuel.loading}
            error={fuel.error}
            registrationNumber={fuel.registrationNumber}
            playable={fuel.playable}
            onPlay={fuel.onPlay}
            canReview={fuel.canReview}
            onReview={fuel.onReview}
            focusKey={fuel.focusKey}
          />
          {idling ? (
            <TripIdlingCard data={idling.data} loading={idling.loading} error={idling.error} />
          ) : null}
          {showTripCost ? <TripCostCard trip={trip} tolls={tolls} role={getUserRole()} /> : null}
          <RouteSapCard key={id} trip={trip} />
          {deviations.show ? (
            <TripDeviationsCard
              deviations={deviations.records}
              loading={deviations.loading}
              playable={timeline.playable}
              onPlay={timeline.onPlay}
              focusId={deviations.focusId}
            />
          ) : null}
        </div>
      </div>
    </>
  );
}
