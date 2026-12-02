import OpsTable from '../shared/OpsTable';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsUnavailable from '../shared/OpsUnavailable';
import OpsError from '../shared/OpsError';
import OpsPill from '../shared/OpsPill';
import OpsSkeleton from '../shared/OpsSkeleton';
import { words } from '../shared/opsFormat';
import { isNotFound } from '../shared/opsErrors';
import { PASS_FILTERS, passFlags, tripIdOf, validityOf, verificationOf } from './ewbModel';
import useKeysetPages from './useKeysetPages';
import LoadMoreFoot from './LoadMoreFoot';
import './ewb.css';

const STATES = [
  'OD',
  'JH',
  'CG',
  'MP',
  'BR',
  'RJ',
  'UP',
  'MH',
  'GJ',
  'HR',
  'KA',
  'TS',
  'WB',
  'AP',
  'TN',
  'GA',
];

/**
 * Mineral transit passes that need a look [24]: expiring or expired, a field
 * that disagrees with the trip, or one pass number on two loads (the main
 * forgery pattern). A flag asks a person to look; it is not proof.
 */
export default function PassesPanel() {
  const [filter, setFilter] = useState('all');
  const [state, setState] = useState('');
  const status = PASS_FILTERS.find((f) => f.id === filter)?.status || undefined;
  const list = useKeysetPages(
    (params, signal) =>
      TripOpsService.listPasses(
        { status, state: state || undefined, limit: 50, ...params },
        signal,
      ),
    [filter, state],
    `passes:${filter}:${state}`,
  );

  return (
    <OpsCard
      flush
      title="Transit passes"
      subtitle="State e-transit passes, Bihar ISTP and DAE permits on your loads that need a look."
    >
      <div className="ewb-filters">
        <div className="tops-segment" role="group" aria-label="Flag">
          {PASS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          className="tops-select"
          aria-label="State"
          value={state}
          onChange={(event) => setState(event.target.value)}
        >
          <option value="">All states</option>
          {STATES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </div>
      {list.loading && !list.loaded ? (
        <div className="ewb-card-body">
          <OpsSkeleton rows={4} />
        </div>
      ) : list.error ? (
        <div className="ewb-card-body">
          {isNotFound(list.error) ? (
            <OpsUnavailable what="Transit passes are" />
          ) : (
            <OpsError error={list.error} onRetry={list.refetch} />
          )}
        </div>
      ) : !list.items.length ? (
        <div className="ewb-card-body">
          <OpsEmpty title="No pass needs a look">
            Passes added on a trip’s loads show here when they near expiry, disagree with the trip,
            or reuse a number.
          </OpsEmpty>
        </div>
      ) : (
        <>
          <OpsTable
            columns={[
              { key: 'column0', label: 'Pass' },
              { key: 'column1', label: 'State' },
              { key: 'column2', label: 'Vehicle' },
              { key: 'column3', label: 'Valid' },
              { key: 'column4', label: 'Portal check' },
              { key: 'column5', label: 'Flags' },
              { key: 'column6', label: 'Trip' },
            ]}
            body={
              <>
                <tbody>
                  {list.items.map((row) => {
                    const pass = row.pass || {};
                    const validity = validityOf(pass.validUpto, {
                      expiring: (row.flags || []).includes('EXPIRING'),
                    });
                    const verify = verificationOf(pass);
                    const tripId = tripIdOf(row);
                    return (
                      <tr key={pass._id || `${row.loadId}:${pass.passNumber}`}>
                        <td>
                          <span className="ewb-num">{pass.passNumber || '—'}</span>
                          <span className="ewb-sub">{words(pass.kind)}</span>
                        </td>
                        <td>{pass.state || <span className="tops-missing">—</span>}</td>
                        <td className="ewb-num">{row.vehicleReg || pass.vehicleReg || '—'}</td>
                        <td>
                          {validity.missing ? (
                            <span className="tops-missing">Not on record</span>
                          ) : (
                            <OpsPill tone={validity.tone} small>
                              {validity.text}
                            </OpsPill>
                          )}
                        </td>
                        <td>
                          <OpsPill tone={verify.tone} small>
                            {verify.text}
                          </OpsPill>
                        </td>
                        <td>
                          <span className="ewb-candidates">
                            {passFlags(row.flags).map((f) => (
                              <OpsPill key={f.flag} tone={f.tone} small>
                                {f.text}
                              </OpsPill>
                            ))}
                          </span>
                        </td>
                        <td>
                          {tripId ? (
                            <Link className="tops-link" to={`/auto-trips/${tripId}?tab=paperwork`}>
                              Open trip →
                            </Link>
                          ) : (
                            <span className="tops-chip">
                              {row.tripKey ? 'Trip not linked here' : 'No trip'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </>
            }
          />
          <LoadMoreFoot
            noun="passes"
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
