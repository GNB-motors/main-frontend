import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import TripStatus from '../../AutoTrips/TripStatus';
import { TripFlagChips } from '../../AutoTrips/TripStatusNotes';
import { titleCasePlace } from '../../AutoTrips/tripListModel';
import { fmtDateRange } from '../../AutoTrips/autoTripFormat';
import TripOpsKpis from './TripOpsKpis';
import '../shared/tripOps.css';
import './tripDetail.css';

/**
 * The trip's entity header card, built like the Vehicle Detail header
 * (VehicleHeaderCard): plate and status pills, a descriptor line (pickup →
 * drop · dates · driver), the owner's actions, a notice strip naming what is
 * missing, and the KPI strip whose tiles open their tab.
 */
export default function TripHeaderCard({
  trip,
  dest,
  open,
  lastDrop,
  frozen,
  canEdit,
  busy,
  answerHref,
  notices,
  tiles,
  onGoTab,
  onConfirm,
  onDismiss,
}) {
  const driverName = trip.driver?.name || trip.driver?.mobileNumber;
  const dates = fmtDateRange(
    trip.pickup?.arrivedAt || trip.pickup?.departedAt,
    open ? null : lastDrop?.arrivedAt,
  );
  return (
    <section className="tdx-head" aria-label="Trip">
      <div className="tdx-head-top">
        <div>
          <div className="tdx-identity">
            <h1>{trip.registrationNumber || 'Trip'}</h1>
            <TripStatus status={trip.status} />
            {frozen && trip.status !== 'CONFIRMED' && trip.status !== 'DISMISSED' ? (
              <span className="tops-pill">Locked</span>
            ) : null}
            <TripFlagChips trip={trip} />
          </div>
          <div className="tdx-descriptor">
            <span>
              <span title={trip.pickup?.name || trip.pickup?.label || undefined}>
                {trip.pickup?.name || trip.pickup?.label
                  ? titleCasePlace(trip.pickup.name || trip.pickup.label)
                  : 'Pickup not recorded'}
              </span>{' '}
              <span className="tdx-route-arrow" aria-hidden="true">
                →
              </span>{' '}
              <span className={`atx-route-to--${dest.state}`} title={dest.title || undefined}>
                {dest.text}
              </span>
            </span>
            <span>{dates || 'Date not recorded'}</span>
            <span>{driverName ? titleCasePlace(driverName) : 'No driver linked'}</span>
            {answerHref && !frozen ? (
              <span>
                <Link to={answerHref}>Is this place a drop? Answer it on Places</Link>
              </span>
            ) : null}
          </div>
        </div>
        {canEdit && !frozen ? (
          <div className="tdx-actions">
            {trip.status !== 'DISMISSED' ? (
              <button
                type="button"
                className="tops-btn tops-btn--danger"
                disabled={busy}
                onClick={onDismiss}
              >
                Not a real trip
              </button>
            ) : null}
            {trip.status !== 'CONFIRMED' ? (
              <button
                type="button"
                className="tops-btn tops-btn--primary"
                disabled={busy}
                onClick={onConfirm}
              >
                <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                Confirm trip
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {notices.length ? (
        <div className="tdx-notice">
          <span aria-hidden="true">✧</span>
          <div>
            {notices.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          <button type="button" className="tops-link" onClick={() => onGoTab('papers')}>
            Papers →
          </button>
        </div>
      ) : null}
      <TripOpsKpis tiles={tiles} onGoTab={onGoTab} />
    </section>
  );
}
