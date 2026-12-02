import OpsTable from '../shared/OpsTable';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { useApi } from '../../../hooks/useApi';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import { getVehicleList } from '../../../services/vehicleListService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsUnavailable from '../shared/OpsUnavailable';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { isConflict, isNotFound, opsErrorMessage } from '../shared/opsErrors';
import useKeysetPages from './useKeysetPages';
import UnlinkedLoadRow from './UnlinkedLoadRow';
import LoadMoreFoot from './LoadMoreFoot';
import './ewb.css';

/** Each row keeps its own Idempotency-Key. */
const byId = { scopeOf: (payload) => payload.id };

/** An IST calendar day as the instant it starts (`from`) or ends (`to`). */
function istBound(ymd, end) {
  if (!ymd) return undefined;
  return new Date(`${ymd}T${end ? '23:59:59.999' : '00:00:00.000'}+05:30`).toISOString();
}

/** Loads with no trip [11], each with its candidate trips for a one-click link [9]. */
export default function UnlinkedLoadsPanel() {
  const [vehicleId, setVehicleId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const vehicles = useApi((signal) => getVehicleList({ signal }), [], { scopeKey: 'vehicles' });
  const scopeKey = `unlinked:${vehicleId}:${from}:${to}`;
  const list = useKeysetPages(
    (params, signal) =>
      TripOpsService.unlinkedLoads(
        {
          vehicleId: vehicleId || undefined,
          from: istBound(from, false),
          to: istBound(to, true),
          limit: 50,
          ...params,
        },
        signal,
      ),
    [vehicleId, from, to],
    scopeKey,
  );
  const link = useOpsMutation((payload, opts) => TripOpsService.linkLoad(payload, opts), byId);

  const doLink = async (load, tripKey) => {
    try {
      await link.mutate({ id: load._id, rev: load.rev, tripKey });
      toast.success('Load linked to the trip');
      list.patch(load._id, null);
    } catch (error) {
      toast.error(opsErrorMessage(error));
      if (isConflict(error)) list.refetch();
    }
  };

  return (
    <OpsCard
      flush
      title="Loads with no trip"
      subtitle="A load links itself when exactly one trip of its truck covers its time. These had none, or more than one."
    >
      <div className="ewb-filters">
        <select
          className="tops-select"
          aria-label="Vehicle"
          value={vehicleId}
          disabled={vehicles.loading}
          onChange={(event) => setVehicleId(event.target.value)}
        >
          <option value="">
            {vehicles.error ? 'All vehicles (list did not load)' : 'All vehicles'}
          </option>
          {(vehicles.data || []).map((v) => (
            <option key={v._id} value={v._id}>
              {v.registrationNumber}
            </option>
          ))}
        </select>
        <label className="ewb-filter-note" htmlFor="ewb-unlinked-from">
          From
        </label>
        <input
          id="ewb-unlinked-from"
          aria-label="From date"
          type="date"
          className="tops-input"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <label className="ewb-filter-note" htmlFor="ewb-unlinked-to">
          To
        </label>
        <input
          id="ewb-unlinked-to"
          aria-label="To date"
          type="date"
          className="tops-input"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </div>
      {list.loading && !list.loaded ? (
        <div className="ewb-card-body">
          <OpsSkeleton rows={4} />
        </div>
      ) : list.error ? (
        <div className="ewb-card-body">
          {isNotFound(list.error) ? (
            <OpsUnavailable what="Unlinked loads are" />
          ) : (
            <OpsError error={list.error} onRetry={list.refetch} />
          )}
        </div>
      ) : !list.items.length ? (
        <div className="ewb-card-body">
          <OpsEmpty title="Every load is on a trip">
            Loads that arrive before their trip, or that fit two trips, wait here for a pick.
          </OpsEmpty>
        </div>
      ) : (
        <>
          <OpsTable
            columns={[
              { key: 'column0', label: 'Vehicle' },
              { key: 'column1', label: 'Date' },
              { key: 'column2', label: 'Material · route' },
              { key: 'column3', label: 'Loaded', align: 'right' },
              { key: 'column4', label: 'E-way bills' },
              { key: 'column5', label: 'Trips that fit' },
            ]}
            body={
              <>
                <tbody>
                  {list.items.map((load) => (
                    <UnlinkedLoadRow
                      key={load._id}
                      load={load}
                      busy={link.loading}
                      onLink={doLink}
                    />
                  ))}
                </tbody>
              </>
            }
          />
          <LoadMoreFoot
            noun="loads"
            shown={list.items.length}
            hasMore={list.hasMore}
            loadingMore={list.loadingMore}
            error={list.moreError}
            onMore={list.loadMore}
          />
        </>
      )}
    </OpsCard>
  );
}
