import { useState } from 'react';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../../TripOps/shared/OpsCard';
import OpsEmpty from '../../TripOps/shared/OpsEmpty';
import OpsError from '../../TripOps/shared/OpsError';
import OpsPill from '../../TripOps/shared/OpsPill';
import OpsSkeleton from '../../TripOps/shared/OpsSkeleton';
import { day } from '../../TripOps/shared/opsFormat';
import ComplianceEditor from './ComplianceEditor';
import { attentionCount, expiryState, portalLabel } from './complianceModel';
import '../../TripOps/shared/tripOps.css';
import './vehicleCompliance.css';

/**
 * Compliance (handoff decision D7): the state mining-portal registrations this
 * truck holds (i3MS, Bihar VLTD, …) and when each runs out. The transit-pass
 * checks read this list before a truck is sent to a mine. No expiry on record
 * is said out loud, never shown as valid.
 */
export default function CompliancePanel({ vehicleId }) {
  const [mode, setMode] = useState('view');
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.vehicleCompliance(vehicleId, signal),
    [vehicleId],
    { enabled: Boolean(vehicleId), scopeKey: `vehicle-compliance:${vehicleId}` },
  );
  const compliance = data?.compliance || null;
  const registrations = compliance?.registrations || [];
  const attention = attentionCount(registrations);

  return (
    <PanelErrorBoundary name="vehicle-compliance">
      <div className="tops-panel">
        <OpsCard
          flush
          title="State mining-portal registrations"
          count={
            compliance ? (attention ? `${attention} need attention` : registrations.length) : null
          }
          countBad={attention > 0}
          subtitle="Registrations this truck needs before a mine will issue it a transit pass."
          actions={
            compliance && mode === 'view' ? (
              <button type="button" className="tops-link" onClick={() => setMode('edit')}>
                {registrations.length ? 'Edit →' : 'Add →'}
              </button>
            ) : null
          }
        >
          {!vehicleId ? (
            <div style={{ padding: '0 20px 20px' }}>
              <OpsEmpty title="This vehicle is not in the fleet master">
                Add it under Vehicles to keep its portal registrations here.
              </OpsEmpty>
            </div>
          ) : loading && !data ? (
            <div style={{ padding: '0 20px 20px' }}>
              <OpsSkeleton rows={3} />
            </div>
          ) : error ? (
            <div style={{ padding: '0 20px 20px' }}>
              <OpsError error={error} onRetry={refetch} />
            </div>
          ) : mode === 'edit' ? (
            <ComplianceEditor
              key={compliance?.rev ?? 0}
              vehicleId={vehicleId}
              registrations={registrations}
              rev={compliance?.rev ?? 0}
              onCancel={() => setMode('view')}
              onSaved={() => {
                setMode('view');
                refetch();
              }}
              onConflict={refetch}
            />
          ) : !registrations.length ? (
            <div style={{ padding: '0 20px 20px' }}>
              <OpsEmpty
                title="No portal registrations on record"
                action={
                  <button
                    type="button"
                    className="tops-btn tops-btn--tinted tops-btn--sm"
                    onClick={() => setMode('edit')}
                  >
                    Add a registration
                  </button>
                }
              >
                Odisha i3MS, Bihar VLTD and similar registrations can’t be checked until they are
                recorded here.
              </OpsEmpty>
            </div>
          ) : (
            <>
              <div className="tops-table-wrap">
                <table className="tops-table">
                  <thead>
                    <tr>
                      <th>Portal</th>
                      <th>State</th>
                      <th>Registration no.</th>
                      <th>Valid from</th>
                      <th>Valid until</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.map((row, index) => {
                      const expiry = expiryState(row.validUpto, {
                        expiring: row.expiring === true,
                      });
                      return (
                        <tr key={row._id || `${row.portal}-${row.registrationNumber}-${index}`}>
                          <td>{portalLabel(row.portal)}</td>
                          <td className="is-secondary">{row.state || '—'}</td>
                          <td className="tops-mono">{row.registrationNumber || '—'}</td>
                          <td className="is-secondary">{day(row.validFrom)}</td>
                          <td className="is-secondary">{day(row.validUpto)}</td>
                          <td>
                            <OpsPill tone={expiry.tone} small>
                              {expiry.text}
                            </OpsPill>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="vdt-note">
                Flagged 30 days before expiry, so there is time to renew before a pass is refused.
              </p>
            </>
          )}
        </OpsCard>
      </div>
    </PanelErrorBoundary>
  );
}
