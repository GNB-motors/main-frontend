import { ArrowLeft, ArrowUpRight, History, MapPin, Navigation, Route, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import HubDateBar from '../Mileage/components/HubDateBar';
import { formatDateTimeIST } from '../../utils/dateUtils';
import { openInGoogleMaps } from '../../utils/googleMapsLink';
import { tollTripTrackLink } from '../Tolls/tollTrackLinks';
import { knownAmount } from '../Tolls/tollCrossingFacts';
import { inr } from '../Tolls/tollsView';
import '../Mileage/MileagePage.css';
import './PlaceDetailPanel.css';
import './TollDetailPanel.css';

/** Content for the existing Places rail. Map layout and toll layer controls stay owned by Track. */
export default function TollDetailPanel({
  query,
  fallback,
  preset,
  range,
  vehicleId,
  onPreset,
  onRange,
  onClose,
  onClearTruck,
}) {
  const plaza = query.data?.plaza || fallback;
  const ready = Boolean(query.data) && !query.error;
  return (
    <section
      className="railview railview--detail open lt-place-detail lt-toll-detail"
      aria-label="Toll details"
    >
      <div className="pd-topbar">
        <button type="button" className="pd-back" onClick={onClose}>
          <ArrowLeft size={15} aria-hidden /> All places
        </button>
        <span className="pd-context">Toll details</span>
      </div>
      <div className="pd-body">
        <header className="pd-hero">
          <div className="pd-identity">
            <div className="pd-place-icon" style={{ '--pd-type-color': 'var(--rd-pl-toll)' }}>
              <MapPin size={23} aria-hidden />
            </div>
            <div className="pd-title">
              <div className="pd-type">Toll plaza</div>
              <h2>{plaza?.name || 'Toll plaza'}</h2>
            </div>
          </div>
          {(plaza?.nhNo || plaza?.state) && (
            <p className="pd-location">
              <MapPin size={13} aria-hidden />
              {[plaza.nhNo ? `NH ${plaza.nhNo}` : null, plaza.state].filter(Boolean).join(' · ')}
            </p>
          )}
          {Number.isFinite(plaza?.lat) && Number.isFinite(plaza?.lng) && (
            <div className="pd-actions">
              <button
                type="button"
                className="pd-action pd-action--primary"
                onClick={() => openInGoogleMaps(plaza)}
              >
                <Navigation size={14} aria-hidden /> Open in Maps{' '}
                <ArrowUpRight size={13} aria-hidden />
              </button>
            </div>
          )}
        </header>
        <div className="lt-toll-dates">
          <HubDateBar preset={preset} range={range} onPreset={onPreset} onRange={onRange} />
          <span className="lt-toll-zone">IST calendar dates</span>
        </div>
        {vehicleId && (
          <div className="lt-toll-truck-scope">
            <span>
              <Truck size={13} aria-hidden />
              Selected truck only
            </span>
            <button type="button" className="pd-text-link" onClick={onClearTruck}>
              All trucks
            </button>
          </div>
        )}
        {query.error ? (
          <div className="pd-empty" role="alert">
            <p>{query.errorInfo.message}</p>
            <button type="button" className="pd-action" onClick={query.refetch}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <dl className="lt-toll-stats" aria-label="Toll summary">
              {[
                ['Crossings', 'crossings'],
                ['Trucks', 'trucks'],
                ['Trips', 'trips'],
                ['Unpriced', 'unknownPasses'],
              ].map(([label, key]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{ready ? plaza[key].toLocaleString('en-IN') : '…'}</dd>
                </div>
              ))}
            </dl>
            <section className="lt-toll-money" aria-label="Toll amount">
              <div>
                <span>Known toll amount</span>
                <strong>{ready ? knownAmount(plaza).text : '…'}</strong>
              </div>
              {ready && plaza.unknownPasses > 0 && (
                <p className="lt-toll-partial">
                  Partial total · {plaza.unknownPasses} unpriced charges
                </p>
              )}
              <dl>
                <div>
                  <dt>Accepted bills</dt>
                  <dd>{ready ? inr(plaza.acceptedBillInr) : '…'}</dd>
                </div>
                <div>
                  <dt>Unreconciled estimates</dt>
                  <dd>{ready ? inr(plaza.estimateInr) : '…'}</dd>
                </div>
                {ready && plaza.manualInr !== 0 && (
                  <div>
                    <dt>Manual charges</dt>
                    <dd>{inr(plaza.manualInr)}</dd>
                  </div>
                )}
              </dl>
              <p>Accepted bills replace their linked estimates.</p>
            </section>
            {ready && (
              <div className="lt-toll-directions">
                <span>
                  Onward <b>{plaza.onward}</b>
                </span>
                <span>
                  Return <b>{plaza.returned}</b>
                </span>
                {plaza.unknownDirection > 0 && (
                  <span>
                    Unknown <b>{plaza.unknownDirection}</b>
                  </span>
                )}
              </div>
            )}
            <section
              className="pd-section lt-toll-trips"
              aria-label="Recent trips through this toll"
            >
              <div className="pd-section-head">
                <h3>
                  <History size={15} aria-hidden /> Recent trips
                </h3>
                <span>{ready ? query.data.totalTrips : '…'}</span>
              </div>
              <p className="lt-toll-help">Trips that crossed this toll in the selected dates.</p>
              {query.loading && !ready ? (
                <p role="status" className="pd-empty">
                  Loading toll crossings…
                </p>
              ) : query.trips.length ? (
                <ul className="lt-toll-trip-list">
                  {query.trips.map((trip) => {
                    const track = tollTripTrackLink(trip);
                    return (
                      <li key={trip.key}>
                        <div className="lt-toll-trip-title">
                          <strong>{trip.registrationNumber || 'Vehicle not known'}</strong>
                          <span>
                            {trip.crossings} crossing{trip.crossings === 1 ? '' : 's'}
                          </span>
                        </div>
                        {(trip.fromName || trip.toName) && (
                          <p className="lt-toll-route">
                            {trip.fromName || 'Start not recorded'} →{' '}
                            {trip.toName || 'Destination not recorded'}
                          </p>
                        )}
                        <time>{formatDateTimeIST(trip.lastCrossedAt)}</time>
                        {trip.driverName && (
                          <span className="lt-toll-driver">{trip.driverName}</span>
                        )}
                        <div className="lt-toll-trip-actions">
                          {trip.recordAvailable && trip.kind === 'AUTO_TRIP' && (
                            <Link className="pd-text-link" to={`/auto-trips/${trip.tripId}`}>
                              View trip <ArrowUpRight size={12} aria-hidden />
                            </Link>
                          )}
                          {track && (
                            <Link className="pd-text-link" to={track}>
                              <Route size={12} aria-hidden /> Track trip
                            </Link>
                          )}
                          {!trip.recordAvailable && <span>Trip record unavailable</span>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="pd-empty">No recorded crossing trips in these dates.</p>
              )}
              {ready && plaza.unattributedCrossings > 0 && (
                <p className="lt-toll-help">
                  {plaza.unattributedCrossings} crossing
                  {plaza.unattributedCrossings === 1 ? ' has' : 's have'} no linked trip.
                </p>
              )}
              {query.moreError && (
                <p className="pd-empty" role="alert">
                  More trips could not be loaded. Your current list is retained.
                </p>
              )}
              {query.nextCursor && (
                <button
                  type="button"
                  className="pd-show-visits"
                  disabled={query.moreLoading}
                  onClick={query.loadMore}
                >
                  {query.moreLoading
                    ? 'Loading trips…'
                    : query.moreError
                      ? 'Try loading more trips again'
                      : 'Load more trips'}
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </section>
  );
}
