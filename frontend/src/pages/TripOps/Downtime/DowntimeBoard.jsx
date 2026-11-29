import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { ago } from '../shared/opsFormat';
import DowntimeBoardRow from './DowntimeBoardRow';
import { sortBoard } from './downtimeModel';

/**
 * The board (GET /downtime/open): which truck is down, why, where, how long,
 * what it waits for, and the loss so far — ticking from `now`, nothing written.
 * Sorted by time down until the loss maths lands (handoff §3.4).
 */
export default function DowntimeBoard({ data, loading, error, refetch, now, onOpen, onOpenNew }) {
  const items = sortBoard(data?.items || [], now);
  return (
    <OpsCard
      flush
      title="Open episodes"
      count={data ? items.length : null}
      subtitle={
        data?.asOf
          ? `Longest down first · loss works from each truck’s own tonnes × rate · updated ${ago(data.asOf)}`
          : 'Longest down first · loss works from each truck’s own tonnes × rate'
      }
    >
      {loading && !data ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsSkeleton rows={5} />
        </div>
      ) : error ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsError error={error} onRetry={refetch} />
        </div>
      ) : !items.length ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsEmpty
            title="No truck is down right now"
            action={
              <button
                type="button"
                className="tops-btn tops-btn--tinted tops-btn--sm"
                onClick={onOpenNew}
              >
                Open an episode
              </button>
            }
          >
            Episodes open from an SOS breakdown, a workshop stop or a truck set to maintenance. Open
            one by hand when you know a truck is off the road.
          </OpsEmpty>
        </div>
      ) : (
        <div className="tops-table-wrap">
          <table className="tops-table">
            <thead>
              <tr>
                <th>Truck</th>
                <th>Cause · place</th>
                <th className="is-num">Time down</th>
                <th>Stage</th>
                <th>Promised ready</th>
                <th className="is-num">Loss so far</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((episode) => (
                <DowntimeBoardRow key={episode._id} episode={episode} now={now} onOpen={onOpen} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </OpsCard>
  );
}
