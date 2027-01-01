import { Link } from 'react-router-dom';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsPill from '../shared/OpsPill';
import { dayTime, words } from '../shared/opsFormat';
import { ewbState } from './paperModel';
import '../shared/tripOps.css';

/**
 * The e-way bills on one load: valid until when, which truck the bill names
 * against the trip's truck, and the Part-B / extension state. Bills are
 * received from the GST network and attached on the E-way Bills page; here
 * the owner acts on them (Part-B when the truck differs, extend before expiry).
 */
export default function EwbCard({ load, tripReg, canAct, onAction }) {
  const ewbs = load?.ewbs || [];
  const delivered = load?.status && load.status !== 'OPEN';
  const attach = (
    <Link to="/trip-ops/eway-bills" className="tops-link">
      Attach a received bill →
    </Link>
  );
  return (
    <OpsCard
      title="E-way bills"
      count={ewbs.length || null}
      actions={ewbs.length ? attach : null}
      flush={ewbs.length > 0}
    >
      {ewbs.length ? (
        <div className="tops-table-wrap">
          <table className="tops-table">
            <thead>
              <tr>
                <th>E-way bill</th>
                <th>Valid until</th>
                <th>Truck on the bill</th>
                <th>Part-B</th>
                <th>Extension</th>
                {canAct ? <th aria-label="Actions" /> : null}
              </tr>
            </thead>
            <tbody>
              {ewbs.map((ewb) => {
                const state = ewbState(ewb, { tripReg, delivered });
                return (
                  <tr key={ewb._id}>
                    <td className="tops-mono">{ewb.number}</td>
                    <td>
                      {dayTime(ewb.validUpto)}{' '}
                      {state.cancelled ? (
                        <OpsPill tone="bad" small>
                          Cancelled
                        </OpsPill>
                      ) : state.expired ? (
                        <OpsPill tone="bad" small>
                          Expired
                        </OpsPill>
                      ) : null}
                    </td>
                    <td>
                      <span className="tops-mono">{ewb.vehicleOnEwb || '—'}</span>{' '}
                      {state.vehicleMismatch ? (
                        <OpsPill tone="warn" small>
                          Not this truck
                        </OpsPill>
                      ) : null}
                    </td>
                    <td className="is-secondary" title={ewb.partB?.error || undefined}>
                      {state.partBFailed
                        ? `Failed: ${ewb.partB?.error || 'no reason given'}`
                        : words(ewb.partB?.status) || 'None'}
                    </td>
                    <td className="is-secondary" title={ewb.extend?.error || undefined}>
                      {state.extendNotAvailable
                        ? 'Not available through GST yet'
                        : state.extendUnconfirmed
                          ? 'Not confirmed · check the portal'
                          : words(ewb.extend?.status) || 'None'}
                    </td>
                    {canAct ? (
                      <td>
                        {state.needsPartB ? (
                          <button
                            type="button"
                            className="tops-link"
                            onClick={() => onAction('partB', ewb)}
                          >
                            Update Part-B
                          </button>
                        ) : null}{' '}
                        {!delivered && !state.cancelled ? (
                          <button
                            type="button"
                            className="tops-link"
                            onClick={() => onAction('extend', ewb)}
                          >
                            Extend
                          </button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <OpsEmpty title="No e-way bill on this load" action={attach}>
          Bills the consignor makes for your branch GSTIN arrive on the E-way Bills page. Attach one
          there, or add a photo of it as a paper.
        </OpsEmpty>
      )}
    </OpsCard>
  );
}
