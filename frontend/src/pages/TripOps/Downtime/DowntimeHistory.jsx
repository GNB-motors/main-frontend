import OpsTable from '../shared/OpsTable';
import { useId, useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { dayTime, hoursText, words } from '../shared/opsFormat';
import { causeText, hoursDown } from './downtimeModel';
import { historyQuery } from './historyQuery';
import VehicleSelect from './VehicleSelect';
import './downtime.css';

/** Every episode, open and closed, newest first (GET /downtime, keyset pages). */
export default function DowntimeHistory({ now, onOpen }) {
  const uid = useId();
  const [filters, setFilters] = useState({ vehicleId: null, from: '', to: '' });
  const [cursors, setCursors] = useState([null]);
  const cursor = cursors.at(-1);
  const scope = `${filters.vehicleId || ''}|${filters.from}|${filters.to}|${cursor || ''}`;
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.downtimeHistory(historyQuery(filters, cursor), signal),
    [scope],
    { scopeKey: `downtime-history:${scope}` },
  );
  const setFilter = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setCursors([null]);
  };
  const items = data?.items || [];

  return (
    <OpsCard flush title="Episode history" subtitle="Open and closed, newest first">
      <div className="dtx-filters">
        <div className="tops-field">
          <label htmlFor={`${uid}-vehicle`}>Truck</label>
          <VehicleSelect
            id={`${uid}-vehicle`}
            value={filters.vehicleId}
            allLabel="All trucks"
            onChange={(vehicleId) => setFilter({ vehicleId })}
          />
        </div>
        <div className="tops-field">
          <label htmlFor={`${uid}-from`}>From</label>
          <input
            id={`${uid}-from`}
            aria-label="From"
            type="date"
            className="tops-input"
            value={filters.from}
            onChange={(event) => setFilter({ from: event.target.value })}
          />
        </div>
        <div className="tops-field">
          <label htmlFor={`${uid}-to`}>To</label>
          <input
            id={`${uid}-to`}
            aria-label="To"
            type="date"
            className="tops-input"
            value={filters.to}
            onChange={(event) => setFilter({ to: event.target.value })}
          />
        </div>
      </div>
      {loading && !data ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsSkeleton rows={6} />
        </div>
      ) : error ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsError error={error} onRetry={refetch} />
        </div>
      ) : !items.length ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsEmpty title="No episodes in this range">
            Change the truck or the dates. Episodes start when a truck breaks down, goes to a
            workshop or is opened by hand.
          </OpsEmpty>
        </div>
      ) : (
        <>
          <OpsTable
            columns={[
              { key: 'column0', label: 'Truck' },
              { key: 'column1', label: 'Went down' },
              { key: 'column2', label: 'Back on the road' },
              { key: 'column3', label: 'Time down', align: 'right' },
              { key: 'column4', label: 'Cause' },
              { key: 'column5', label: 'Place' },
              { key: 'column6', label: 'Kind' },
            ]}
            body={
              <>
                <tbody>
                  {items.map((episode) => (
                    <tr
                      key={episode._id}
                      tabIndex={0}
                      aria-label={`${episode.registrationNumber || 'Truck'} from ${dayTime(episode.startedAt)}. Open the episode.`}
                      onClick={() => onOpen(episode)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onOpen(episode);
                        }
                      }}
                    >
                      <td className="tops-mono">{episode.registrationNumber || '—'}</td>
                      <td className="is-secondary">{dayTime(episode.startedAt)}</td>
                      <td className="is-secondary">
                        {episode.endedAt ? (
                          dayTime(episode.endedAt)
                        ) : (
                          <span className="tops-chip">Still down</span>
                        )}
                      </td>
                      <td className="is-num">{hoursText(hoursDown(episode, now))}</td>
                      <td>{causeText(episode) || <span className="tops-chip">Not given</span>}</td>
                      <td className="is-secondary">{episode.place?.name || '—'}</td>
                      <td className="is-secondary">{words(episode.kind) || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </>
            }
          />
          <div className="dtx-pager">
            <span>
              Page {cursors.length} · {items.length} episodes
            </span>
            <span>
              <button
                type="button"
                className="tops-link"
                disabled={cursors.length <= 1 || loading}
                onClick={() => setCursors((prev) => prev.slice(0, -1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="tops-link"
                disabled={!data?.nextCursor || loading}
                onClick={() => setCursors((prev) => [...prev, data.nextCursor])}
              >
                Next
              </button>
            </span>
          </div>
        </>
      )}
    </OpsCard>
  );
}
