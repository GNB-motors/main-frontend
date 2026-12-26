import { Skeleton } from '@/components/ui/skeleton';
import InfoTip from '../../components/redesign/InfoTip';
import { formatINR } from '../../utils/formatters';

const IDLING_TIP =
  'Idling is the engine running while the truck stands still. "Excess" is a stop ' +
  'that lasts as long as your idle limit in Settings or longer, except refuelling. ' +
  'Shorter stops are shown on their own. The ₹ is the fuel on the excess stops that ' +
  'were priced; unpriced excess shows a dash.';

/** Minutes → "1h 35m" / "40 min". null → a dash, a zero stays "0 min". */
function fmtDuration(min) {
  if (min == null) return '—';
  const m = Math.round(min);
  if (m <= 0) return '0 min';
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h && r) return `${h}h ${r}m`;
  if (h) return `${h}h`;
  return `${r} min`;
}

/**
 * How long this trip's truck sat idling — total, the EXCESS (wasted) stops and
 * the short ones, and the ₹ on the priced excess stops. A number the server did not measure is
 * a dash, never a zero; the card never names waste it did not count.
 */
export default function TripIdlingCard({ data = null, loading = false, error = null }) {
  if (loading && !data) {
    return (
      <div className="atx-card atx-dev-card">
        <h2 className="atx-card-title">Idling</h2>
        <Skeleton className="h-4 w-32" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="atx-card atx-dev-card">
        <h2 className="atx-card-title">Idling</h2>
        <p className="atx-muted">Idle time for this trip isn’t available yet.</p>
      </div>
    );
  }

  const { stops = 0, excessStops = 0, totalMin = 0, excessMin = 0, excessRupees = null } = data;
  const { shortStops = null, shortMin = null, shortRupees = null, idleThresholdMin = null } = data;
  const nothing = !stops;

  return (
    <div className="atx-card atx-dev-card">
      <h2 className="atx-card-title">Idling</h2>
      {nothing ? (
        <p className="atx-muted">No engine-on idling recorded on this trip.</p>
      ) : (
        <div className="atx-fields">
          <div className="atx-field">
            <span className="atx-field-label">Total idle time</span>
            <span className="atx-field-value">{fmtDuration(totalMin)}</span>
            <small className="atx-cost-note">
              {stops} {stops === 1 ? 'stop' : 'stops'}, engine on while standing still
            </small>
          </div>
          <div className="atx-field">
            <span className="atx-field-label">
              Excess (wasted)
              <InfoTip text={IDLING_TIP} label="What excess idling means" />
            </span>
            <span className="atx-field-value">{fmtDuration(excessMin)}</span>
            <small className="atx-cost-note">
              {excessStops} {excessStops === 1 ? 'stop' : 'stops'}{' '}
              {idleThresholdMin == null
                ? 'over your idle limit'
                : `of ${idleThresholdMin} min or more`}
            </small>
          </div>
          <div className="atx-field">
            <span className="atx-field-label">Fuel on the wasted idle</span>
            <span className="atx-field-value">
              {excessRupees == null ? '—' : formatINR(excessRupees)}
            </span>
            {excessRupees == null ? (
              <small className="atx-cost-note">Not priced for this trip</small>
            ) : null}
          </div>
          {shortMin != null ? (
            <div className="atx-field">
              <span className="atx-field-label">Short stops</span>
              <span className="atx-field-value">{fmtDuration(shortMin)}</span>
              <small className="atx-cost-note">
                {shortStops} {shortStops === 1 ? 'stop' : 'stops'}
                {idleThresholdMin == null ? '' : ` under ${idleThresholdMin} min`}
                {shortRupees == null ? '' : ` · ${formatINR(shortRupees)}`}
              </small>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
