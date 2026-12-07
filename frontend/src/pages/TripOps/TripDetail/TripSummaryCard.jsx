import { Link } from 'react-router-dom';
import { Route, Clock3, ReceiptText } from 'lucide-react';
import TripLegBar from '../../AutoTrips/TripLegBar';
import TripStopList from '../../AutoTrips/TripStopList';
import { titleCasePlace } from '../../AutoTrips/tripListModel';
import { LONG_PLANT_MIN } from '../../AutoTrips/timelineModel';
import { legBarSegments, unattributedKm } from '../../AutoTrips/tripLegModel.js';
import { runKmOf } from '../../AutoTrips/tripMeasureModel';
import { tollClassText, tollSummary, tollLedgerText } from '../../AutoTrips/tripTolls';
import { fmtDayTime, fmtDuration, fmtKm, stopsOnWayText } from '../../AutoTrips/autoTripFormat';
import TripField from './TripField';
import TripDetailGroup from './TripDetailGroup';

/**
 * The "Trip details" card of the Overview tab: route and load, distance by
 * leg, journey measures, stops and tolls. Moved unchanged out of
 * AutoTripDetailPage; a group shows only when one of its rows has a value.
 */
export default function TripSummaryCard({ trip, dest, open, tolls }) {
  const plantMin = trip.durations?.plantMin;
  const runKm = runKmOf(trip);
  const unattributed = unattributedKm(trip);
  const runTime = trip.durations?.ladenMin ?? trip.durations?.transitMin;
  const hasRunGroup =
    runKm != null ||
    trip.km?.approach != null ||
    trip.km?.return != null ||
    trip.km?.fuelDetour != null ||
    runTime != null ||
    (trip.extraDrops?.length && trip.durations?.transitMin != null) ||
    trip.durations?.approachMin != null ||
    plantMin != null;
  const tollText =
    tollSummary(tolls) ||
    (tolls?.status === 'OK'
      ? 'No toll plazas on this run'
      : tolls?.status === 'FALLBACK'
        ? 'None found yet — road not matched'
        : null);
  return (
    <div className="atx-card atx-summary">
      <h2 className="atx-card-title">Trip details</h2>
      <TripDetailGroup title="Route and load" icon={<Route size={16} aria-hidden="true" />}>
        <div className="atx-fields atx-details-route">
          <TripField label="Loaded at">
            {trip.pickup?.name || trip.pickup?.label
              ? titleCasePlace(trip.pickup.name || trip.pickup.label)
              : 'Not recorded'}
          </TripField>
          <TripField label="Unloaded at">
            {dest.state === 'reached'
              ? dest.text
              : open
                ? 'Not reached yet'
                : `${dest.text.charAt(0).toUpperCase()}${dest.text.slice(1)}`}
          </TripField>
          {trip.material ? <TripField label="Material">{trip.material}</TripField> : null}
          {trip.tonnage != null ? (
            <TripField label="Tonnage">{`${trip.tonnage} t`}</TripField>
          ) : null}
          {trip.extraDrops?.length && trip.drop?.arrivedAt ? (
            <TripField label="First drop at">{fmtDayTime(trip.drop.arrivedAt)}</TripField>
          ) : null}
        </div>
      </TripDetailGroup>
      {legBarSegments(trip).length || unattributed != null ? (
        <TripDetailGroup title="Distance by leg" icon={<Route size={16} aria-hidden="true" />}>
          <div className="atx-fields atx-details-distance">
            <div className="atx-field">
              <TripLegBar trip={trip} />
              <small className="atx-measure-note">
                Travel before loading and after unloading is separate from the loaded distance.
              </small>
            </div>
          </div>
        </TripDetailGroup>
      ) : null}
      {hasRunGroup ? (
        <TripDetailGroup title="Journey measures" icon={<Clock3 size={16} aria-hidden="true" />}>
          <div className="atx-fields atx-details-measures">
            {runTime != null ? (
              <TripField label="Loaded journey elapsed time">{fmtDuration(runTime)}</TripField>
            ) : null}
            {trip.km?.approach != null ? (
              <TripField label="Distance to loading point">{fmtKm(trip.km.approach)}</TripField>
            ) : null}
            {trip.km?.return != null ? (
              <TripField label="Return to plant">{fmtKm(trip.km.return)}</TripField>
            ) : null}
            {trip.km?.fuelDetour != null ? (
              <TripField label="Extra km for fuel">{fmtKm(trip.km.fuelDetour)}</TripField>
            ) : null}
            {/* The loaded run covers every drop, so its time must too (audit TR-01):
                transitMin stops at the FIRST drop. */}
            {trip.extraDrops?.length && trip.durations?.transitMin != null ? (
              <TripField label="To first drop">{fmtDuration(trip.durations.transitMin)}</TripField>
            ) : null}
            {trip.durations?.approachMin != null ? (
              <TripField label="Time to loading point (elapsed)">
                {fmtDuration(trip.durations.approachMin)}
                <small className="atx-measure-note">
                  Before this loading; includes waits between recorded movements.
                </small>
              </TripField>
            ) : null}
            {plantMin != null ? (
              <TripField warn={plantMin > LONG_PLANT_MIN} label="Time at plant">
                {`${fmtDuration(plantMin)}${plantMin > LONG_PLANT_MIN ? ' · long wait' : ''}`}
              </TripField>
            ) : null}
          </div>
        </TripDetailGroup>
      ) : null}
      <TripDetailGroup
        title="Stops and toll costs"
        icon={<ReceiptText size={16} aria-hidden="true" />}
      >
        <div className="atx-fields">
          {trip.stopsSummary ? (
            <TripField wide label="Stops on the way">
              {stopsOnWayText(trip.stopsSummary)}
            </TripField>
          ) : null}
          {tollText ? <TripField label="Tolls on the way">{tollText}</TripField> : null}
          {tollSummary(tolls, 'RETURN') ? (
            <TripField label="Tolls on the way back">{tollSummary(tolls, 'RETURN')}</TripField>
          ) : null}
          {tollLedgerText(tolls) ? (
            <TripField wide label="Toll cost (detected crossings and bills)">
              {tollLedgerText(tolls)}
            </TripField>
          ) : null}
          {tollClassText(tolls) ? (
            <TripField wide label="Toll class">
              {tollClassText(tolls)}
            </TripField>
          ) : null}
          {trip.extraDrops?.length ? (
            <TripField label="Further drops">{trip.extraDrops.length}</TripField>
          ) : null}
          {trip.erpTripId ? (
            <TripField label="ERP trip">
              <Link to={`/erp/trips/${trip.erpTripId}`} className="atx-answer">
                {String(trip.erpTripId).slice(-6)}
              </Link>
            </TripField>
          ) : null}
        </div>
      </TripDetailGroup>
      {/* The plant visit, with the reason for each stop (F8.5). Clicking a row
          opens Track at that stop. */}
      {trip.stops?.length ? (
        <div className="atx-field">
          <div className="atx-field-label">Stops at the plant</div>
          <TripStopList stops={trip.stops} registrationNumber={trip.registrationNumber} />
        </div>
      ) : null}
    </div>
  );
}
