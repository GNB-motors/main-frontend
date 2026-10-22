import { useApi } from '../../hooks/useApi';
import { PredictiveEtaService } from '../../services/PredictiveEtaService';
import { readEta, confidenceEvidenceText, readLegs, legText } from '../LiveTracking/predictiveEtaFormat';

/**
 * The ETA on a trip, next to what actually happened.
 *
 * A trip page already knows where the truck went and when, so this is where a
 * prediction can be judged: the same lane, the same vehicle, the measured
 * prediction beside the arrival that really happened. When the trip has no live
 * prediction yet the section says that, and shows the lane's last MEASURED
 * accuracy if there is one — because "how wrong were we on this lane" is the
 * question a manager has when they look at a trip.
 *
 * Nothing here invents a number. No prediction, no time.
 */
export default function AutoTripEtaCard({ trip }) {
  const plate = String(trip?.registrationNumber || '').toUpperCase();
  const originSiteId = trip?.fromSiteId || trip?.pickup?.orgSiteId || null;
  const destinationSiteId = trip?.toSiteId || trip?.drop?.orgSiteId || null;

  const etaApi = useApi(
    (signal) => PredictiveEtaService.getVehicleEta(plate, {}, { signal }),
    [plate],
    { enabled: Boolean(plate) },
  );
  const calibrationApi = useApi(
    (signal) => PredictiveEtaService.getLaneCalibration(originSiteId, destinationSiteId, { signal }),
    [originSiteId, destinationSiteId],
    { enabled: Boolean(plate && originSiteId && destinationSiteId) },
  );

  const eta = readEta(etaApi.data);
  const legs = readLegs(eta.legs);
  const cal = calibrationApi.data;
  const accuracy = cal?.accuracy || null;
  const evidenceText = confidenceEvidenceText(eta);

  return (
    <section className="atx-card" aria-label="Arrival prediction">
      <h2 className="atx-card-title">Arrival prediction</h2>

      {etaApi.loading && !etaApi.data ? (
        <p className="atx-note">Reading this truck&apos;s own road speeds…</p>
      ) : etaApi.error ? (
        <p className="atx-note">Arrival prediction is unavailable right now.</p>
      ) : eta.shown ? (
        <>
          <p className="atx-note">
            <strong>{eta.time} IST</strong>
            {eta.window ? <span> (likely between {eta.window})</span> : null}
            {eta.remaining ? <span> · {eta.remaining} to go</span> : null}
          </p>
          {eta.destinationName ? (
            <p className="atx-note">
              Going to {eta.destinationName}
              {eta.basisText ? ` — ${eta.basisText}` : ''}.
            </p>
          ) : null}
          <p className="atx-note">
            <strong>{eta.confidenceText}.</strong> {evidenceText || ''}
          </p>
          {legs.length ? (
            <ul className="atx-note">
              {legs.map((leg) => (
                <li key={leg.key}>{legText(leg)}</li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <p className="atx-note">
          {eta.headline}
          {eta.reason ? ` — ${eta.reason}` : '.'}
        </p>
      )}

      {accuracy ? (
        <p className="atx-note">
          Last measured on this lane ({accuracy.samplesSeen} run
          {accuracy.samplesSeen === 1 ? '' : 's'}, {accuracy.sampleCount} of them graded against what
          actually happened): typically {fmtMin(accuracy.medianAbsErrorMin)} out either way
          {accuracy.notGraded ? `, ${accuracy.notGraded} could not be graded` : ''}.
        </p>
      ) : null}
    </section>
  );
}

/** Minutes as "12 min" / "1 h 05 m"; null when there is nothing measured. */
function fmtMin(minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes)) return 'an unknown amount';
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')} m`;
}