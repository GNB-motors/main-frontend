import { Clock, ChevronDown } from 'lucide-react';
import useApi from '../../hooks/useApi';
import { PredictiveEtaService } from '../../services/PredictiveEtaService';
import { readEta, confidenceEvidenceText, readLegs, legText } from './predictiveEtaFormat';

/**
 * The ETA, on the Live page's detail rail.
 *
 * This is what makes ETA v2 non-dark: the frontend actually calls the backend.
 *
 * What it will NOT do, by design:
 *  - show a time without the confidence label and the evidence under it;
 *  - show a time at all when the backend says NOT_ENOUGH_EVIDENCE — it prints
 *    the backend's worded reason instead. That is the whole point of the task:
 *    ETA v2's single typed 30 km/h leg was a number standing in for evidence.
 */
export default function PredictiveEtaSection({ registrationNumber }) {
  const plate = String(registrationNumber || '').toUpperCase();
  const { data, loading, error } = useApi(
    (signal) => PredictiveEtaService.getVehicleEta(plate, {}, { signal }),
    [plate],
  );

  if (!plate) return null;

  const eta = readEta(data);
  const evidenceText = confidenceEvidenceText(eta);
  const legs = readLegs(eta.legs);

  return (
    <details className="sec" open={eta.shown}>
      <summary>
        <Clock size={16} aria-hidden="true" />
        Arrival
        <span className="chev">
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </summary>
      <div className="secbody">
        {loading && !data ? (
          <div className="secnote">Reading this truck&apos;s own road speeds…</div>
        ) : error ? (
          <div className="secnote">Arrival prediction is unavailable right now.</div>
        ) : (
          <>
            <div className="kv">
              <span className="k">{eta.headline}</span>
              <span className="v">
                {eta.shown ? `${eta.time} IST` : '—'}
                {eta.shown && eta.window ? <span className="dim"> ({eta.window})</span> : null}
              </span>
            </div>

            {eta.shown && eta.remaining ? (
              <div className="kv">
                <span className="k">Time to go</span>
                <span className="v">{eta.remaining}</span>
              </div>
            ) : null}

            {eta.destinationName ? (
              <div className="kv">
                <span className="k">Going to</span>
                <span className="v">
                  {eta.destinationName}
                  {eta.basisText ? <span className="dim"> — {eta.basisText}</span> : null}
                </span>
              </div>
            ) : null}

            {eta.shown ? (
              <div className="kv">
                <span className="k">How sure</span>
                <span className="v">{eta.confidenceText}</span>
              </div>
            ) : null}

            {evidenceText ? <div className="secnote">{evidenceText}</div> : null}

            {!eta.shown && eta.reason ? <div className="secnote">{eta.reason}</div> : null}

            {legs.length ? (
              <div className="secnote">
                {legs.length} leg{legs.length === 1 ? '' : 's'} on this corridor:
                <ul>
                  {legs.map((leg) => (
                    <li key={leg.key}>{legText(leg)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </div>
    </details>
  );
}