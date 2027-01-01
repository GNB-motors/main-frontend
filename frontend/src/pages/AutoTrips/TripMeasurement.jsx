import MetricDisputeButton from '../../components/learning/MetricDisputeButton';
import { fmtKm, fmtTripKm } from './autoTripFormat';
import './TripMeasurement.css';

export default function TripMeasurement({ measurement: m, tripId }) {
  if (!m) return <p className="atx-measurement-unavailable">Trip measurement is unavailable.</p>;
  const report = (metric, label, value, unit) => (
    <MetricDisputeButton
      subjectType="TRIP"
      subjectId={tripId}
      metric={metric}
      label={label}
      value={unit === 'km' && Number.isFinite(value) ? Math.round(value) : value}
      unit={unit}
    />
  );
  const source = (s) =>
    ({ odometer: 'Odometer', road: 'Road matched', path: 'GPS path', estimated: 'Estimated' })[s] ||
    'Source not recorded';
  return (
    <section className="atx-card atx-measurement" aria-label="Trip distance and fuel">
      <h3 className="atx-card-title">Trip distance and fuel{m.soFar ? ' so far' : ''}</h3>
      <dl className="atx-measurement-grid">
        <div>
          <dt>Total known km</dt>
          <dd>{fmtTripKm(m.totalKm)}</dd>
          {report('TRIP_DISTANCE_KM', 'Total known distance', m.totalKm, 'km')}
          <small>
            {m.totalKm == null
              ? 'No odometer or GPS distance'
              : m.partial
                ? 'Partly measured'
                : 'Measured distance'}
          </small>
        </div>
        <div>
          <dt>Loaded</dt>
          <dd>{fmtTripKm(m.loadedKm)}</dd>
          {report('TRIP_LOADED_KM', 'Loaded distance', m.loadedKm, 'km')}
          {m.loadedKm != null ? <small>{source(m.sources?.loaded)}</small> : null}
        </div>
        <div>
          <dt>Empty</dt>
          <dd>{fmtTripKm(m.emptyKm)}</dd>
          {report('TRIP_EMPTY_KM', 'Empty distance', m.emptyKm, 'km')}
          {m.emptyKm > 0 ? <small>{source(m.sources?.return)}</small> : null}
        </div>
        <div>
          <dt>Diesel burned</dt>
          <dd>{m.burnedL == null ? '—' : `${m.burnedL} L`}</dd>
          {report('TRIP_FUEL_L', 'Diesel burned', m.burnedL, 'L')}
          <small>
            {m.burnedL == null
              ? 'Measurement unavailable'
              : m.fuelPartial
                ? 'Partial coverage'
                : 'Measured fuel'}
          </small>
        </div>
        <div>
          <dt>Mileage</dt>
          <dd>{m.kmPerL == null ? '—' : `${m.kmPerL} km/L`}</dd>
          {report('TRIP_EFFICIENCY_KMPL', 'Mileage', m.kmPerL, 'km/L')}
          <small>
            {m.kmPerL == null
              ? 'Awaiting measurement'
              : m.efficiencyBasis === 'LOADED_LEG'
                ? 'Loaded leg'
                : 'Whole trip'}
          </small>
        </div>
      </dl>
      <p className="atx-measurement-note">{m.note}</p>
      {m.contextualApproachKm != null ? (
        <p className="atx-measurement-note">
          Approach to pickup: {fmtKm(m.contextualApproachKm)} (shown separately).
        </p>
      ) : null}
    </section>
  );
}
