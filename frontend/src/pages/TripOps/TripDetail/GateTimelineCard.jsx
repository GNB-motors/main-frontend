import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { dayTime, hoursText, tagText, words } from '../shared/opsFormat';
import { isNotFound } from '../shared/opsErrors';
import { formatNum } from '../../../utils/formatters';
import { gateTimeline } from './paperModel';
import './tripDetail.css';

/**
 * The gate timeline at the seller's site for one load (GET /loads/:id/gate-events):
 * gate-in → tare → loaded → gross → gate-out, or rejected with the reason.
 * Stages can be missing or out of order; each says where it came from.
 */
export default function GateTimelineCard({ loadId }) {
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.gateEvents(loadId, signal),
    [loadId],
    { scopeKey: `ops-gate:${loadId}` },
  );
  const rows = gateTimeline(data?.events || []);
  const minutes = data?.turnaround?.minutes;
  let body;
  if (loading && !data) body = <OpsSkeleton rows={4} height={28} />;
  else if (error) {
    body = isNotFound(error) ? (
      <OpsEmpty title="No gate timeline for this load">
        It fills in from the site visit and the gate and weighment papers.
      </OpsEmpty>
    ) : (
      <OpsError error={error} onRetry={refetch} />
    );
  } else if (!rows.length) {
    body = (
      <OpsEmpty title="No gate events yet">
        They come from the truck’s visit to the site and from the gate pass and weighment papers.
      </OpsEmpty>
    );
  } else {
    body = (
      <ol className="tdx-timeline">
        {rows.map((event) => (
          <li
            key={event._id || `${event.stage}-${event.at}`}
            className={event.rejected ? 'is-rejected' : undefined}
          >
            <i aria-hidden="true" />
            <div>
              {event.label}
              {event.rejected && event.reason ? ` · ${tagText(event.reason)}` : ''}
              <small>
                {[
                  event.weightKg != null ? `${formatNum(event.weightKg)} kg` : null,
                  words(event.source) ? `from ${words(event.source).toLowerCase()}` : null,
                  event.note,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
            <span className="tops-mono">{dayTime(event.at)}</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <OpsCard
      title="Gate timeline"
      subtitle={minutes != null ? `${hoursText(minutes / 60)} from gate-in to gate-out` : null}
    >
      {body}
    </OpsCard>
  );
}
