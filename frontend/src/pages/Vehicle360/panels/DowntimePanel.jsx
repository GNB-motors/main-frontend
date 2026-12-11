import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../../TripOps/shared/OpsCard';
import OpsEmpty from '../../TripOps/shared/OpsEmpty';
import OpsError from '../../TripOps/shared/OpsError';
import OpsSkeleton from '../../TripOps/shared/OpsSkeleton';
import { dayTime, hoursText, words } from '../../TripOps/shared/opsFormat';
import { causeText, hoursDown } from '../../TripOps/Downtime/downtimeModel';
import DowntimeOpenCard from './DowntimeOpenCard';
import useNow from '../../TripOps/Downtime/useNow';
import '../../TripOps/shared/tripOps.css';
import '../../TripOps/Downtime/downtime.css';
import './vehicleCompliance.css';

const BOARD = '/trip-ops/downtime';

/**
 * Vehicle details › Downtime (handoff §3.8, decision A8): this truck's open
 * episode, if any, and every episode before it (GET /downtime?vehicleId=).
 */
export default function DowntimePanel({ vehicleId }) {
  const now = useNow(60000);
  const [cursors, setCursors] = useState([null]);
  const cursor = cursors.at(-1);
  const { data, loading, error, refetch } = useApi(
    (signal) =>
      TripOpsService.downtimeHistory(
        { vehicleId, limit: 20, ...(cursor ? { cursor } : {}) },
        signal,
      ),
    [vehicleId, cursor],
    { enabled: Boolean(vehicleId), scopeKey: `vehicle-downtime:${vehicleId}:${cursor || ''}` },
  );
  const items = data?.items || [];
  const open = cursors.length === 1 ? items.find((e) => !e.endedAt) : null;

  if (!vehicleId) {
    return (
      <div className="tops-panel">
        <OpsCard title="Downtime">
          <OpsEmpty title="This vehicle is not in the fleet master">
            Add it under Vehicles to track the time it spends off the road.
          </OpsEmpty>
        </OpsCard>
      </div>
    );
  }

  return (
    <PanelErrorBoundary name="vehicle-downtime">
      <div className="tops-panel">
        {open ? <DowntimeOpenCard episode={open} now={now} /> : null}
        <OpsCard
          flush
          title="Downtime history"
          subtitle="Breakdowns, workshop visits and planned services, newest first"
          actions={
            <Link className="tops-link" to={BOARD}>
              All trucks →
            </Link>
          }
        >
          {loading && !data ? (
            <div style={{ padding: '0 20px 20px' }}>
              <OpsSkeleton rows={4} />
            </div>
          ) : error ? (
            <div style={{ padding: '0 20px 20px' }}>
              <OpsError error={error} onRetry={refetch} />
            </div>
          ) : !items.length ? (
            <div style={{ padding: '0 20px 20px' }}>
              <OpsEmpty title="No downtime on record for this truck">
                Episodes start from an SOS breakdown, a workshop stop, a truck set to maintenance,
                or by hand on the Vehicle Downtime board.
              </OpsEmpty>
            </div>
          ) : (
            <>
              <OperationalView
                charts={() => [
                  {
                    title: 'Time off the road by episode',
                    unit: 'h',
                    positiveTone: 'watch',
                    note: 'Episodes on the current page. Open episodes show elapsed time.',
                    points: items.map((episode) => ({
                      id: episode._id,
                      label: `${causeText(episode) || words(episode.kind) || 'Downtime'} · ${dayTime(episode.startedAt)}`,
                      value: hoursDown(episode, now),
                      details: [
                        ['Place', episode.place?.name],
                        ['Status', episode.endedAt ? 'Closed' : 'Still down'],
                      ],
                    })),
                  },
                ]}
              >
                <div className="tops-table-wrap">
                  <table className="tops-table">
                    <thead>
                      <tr>
                        <th>Went down</th>
                        <th>Back on the road</th>
                        <th className="is-num">Time down</th>
                        <th>Cause</th>
                        <th>Place</th>
                        <th>Kind</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((episode) => (
                        <tr key={episode._id}>
                          <td className="is-secondary">
                            <Link
                              className="tops-link"
                              to={`${BOARD}?episode=${encodeURIComponent(episode._id)}`}
                            >
                              {dayTime(episode.startedAt)}
                            </Link>
                          </td>
                          <td className="is-secondary">
                            {episode.endedAt ? (
                              dayTime(episode.endedAt)
                            ) : (
                              <span className="tops-chip">Still down</span>
                            )}
                          </td>
                          <td className="is-num">{hoursText(hoursDown(episode, now))}</td>
                          <td>
                            {causeText(episode) || <span className="tops-chip">Not given</span>}
                          </td>
                          <td className="is-secondary">{episode.place?.name || '—'}</td>
                          <td className="is-secondary">{words(episode.kind) || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </OperationalView>
              <div className="dtx-pager">
                <span>Page {cursors.length}</span>
                <span>
                  <button
                    type="button"
                    className="tops-link"
                    disabled={cursors.length <= 1 || loading}
                    onClick={() => setCursors((prev) => prev.slice(0, -1))}
                  >
                    Newer
                  </button>
                  <button
                    type="button"
                    className="tops-link"
                    disabled={!data?.nextCursor || loading}
                    onClick={() => setCursors((prev) => [...prev, data.nextCursor])}
                  >
                    Older
                  </button>
                </span>
              </div>
            </>
          )}
        </OpsCard>
      </div>
    </PanelErrorBoundary>
  );
}
