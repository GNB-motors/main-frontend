import { useEffect } from 'react';
import { Navigation } from 'lucide-react';
import SectionCard from '../../components/redesign/SectionCard';
import { useApi } from '../../hooks/useApi';
import { fleetViewService } from '../../services/fleetViewService';
import { formatIst } from '../../utils/redesign/format';
import { etaHasPassed, ETA_PASSED_TEXT } from './etaPassed';
import { namedDestination, heldReason } from './whereNextModel';

/**
 * WhereNextSection — where is this truck likely going?
 *
 * One plain line for the owner: "Likely heading to <place>" with an ETA and
 * distance under it. No model internals (no sample counts, no learned traffic
 * bands, no raw probabilities) and no expand — the top guess is the only thing
 * an owner acts on, and the predicted route still draws on the map from the
 * same data via onPrediction.
 */
export default function WhereNextSection({ registrationNumber, onPrediction = null }) {
  const { data, loading, error } = useApi(
    (signal) => fleetViewService.getWhereNext(registrationNumber, { signal }),
    [registrationNumber],
    { enabled: Boolean(registrationNumber), scopeKey: registrationNumber },
  );

  const held = data?.held === true;
  const destinations = Array.isArray(data?.destinations) ? data.destinations : [];
  const top = destinations[0] ?? null;

  useEffect(() => {
    onPrediction?.({ registrationNumber, data: loading || error ? null : data, open: false });
  }, [registrationNumber, data, loading, error, onPrediction]);

  // Nothing real to say — still asking, endpoint missing, request failed, or
  // no guess with no reason — means no section. A held answer is real, and so
  // is the API's reason for not guessing.
  const noGuessWhy = data?.noPredictionWhy?.text || null;
  if (!held && (loading || error)) return null;

  if (held) {
    return (
      <SectionCard icon={Navigation} tone="info" title="Where next · not sure yet">
        <p className="m-0 text-[12px] text-[var(--rd-ink-2)]">{heldReason(data)}</p>
      </SectionCard>
    );
  }

  if (destinations.length === 0) {
    if (!noGuessWhy) return null;
    return (
      <SectionCard icon={Navigation} tone="info" title="Where next · no guess">
        <p className="m-0 text-[12px] text-[var(--rd-ink-3)]">{noGuessWhy}</p>
      </SectionCard>
    );
  }

  const name = namedDestination(top?.place);
  if (!name) return null;

  const eta = top?.eta ?? null;
  const km = top?.route?.km;
  const sub = [
    etaHasPassed(eta)
      ? ETA_PASSED_TEXT
      : eta?.at && new Date(eta.at).getTime() > Date.now()
        ? `ETA ${formatIst(eta.at)}`
        : null,
    Number.isFinite(km) ? `${Math.round(km)} km` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <SectionCard icon={Navigation} tone="info" title="Likely next stop">
      <p className="m-0 text-[14px] font-semibold text-[var(--rd-ink)]">{name}</p>
      {sub ? <p className="m-0 mt-0.5 text-[12px] text-[var(--rd-ink-2)]">{sub}</p> : null}
    </SectionCard>
  );
}
