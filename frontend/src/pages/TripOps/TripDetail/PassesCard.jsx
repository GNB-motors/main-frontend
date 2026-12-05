import { toast } from 'react-toastify';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsPill from '../shared/OpsPill';
import { dayTime } from '../shared/opsFormat';
import { opsErrorMessage } from '../shared/opsErrors';
import { passFlags } from './paperModel';
import { passKindText } from './passForm';
import '../shared/tripOps.css';

/**
 * Mineral transit passes on one load (eTP, Bihar ISTP, DAE permit…): number,
 * validity, the truck on the pass and every check. Verify opens the state's
 * portal with the number — no login and no scraping behind one.
 */
export default function PassesCard({ load, tripReg, canEdit, onAdd, onEdit, onChanged }) {
  const passes = load?.passes || [];
  const verifyM = useOpsMutation(TripOpsService.verifyPass, {
    scopeOf: (p) => p.passId,
  });

  async function verify(pass) {
    try {
      const res = await verifyM.mutate({ id: load._id, passId: pass._id });
      if (res?.portal?.url) {
        window.open(res.portal.url, '_blank', 'noopener,noreferrer');
        toast.info(
          `Opened ${res.portal.name || 'the state portal'}. Check the pass there and record what it says.`,
        );
      } else {
        toast.info(
          'This state has no portal link yet. Check the pass by hand and record what it says.',
        );
      }
      onChanged();
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  }

  const add = canEdit ? (
    <button type="button" className="tops-link" onClick={onAdd}>
      Add pass →
    </button>
  ) : null;
  return (
    <OpsCard
      title="Transit passes"
      count={passes.length || null}
      actions={passes.length ? add : null}
      flush={passes.length > 0}
    >
      {passes.length ? (
        <div className="tops-table-wrap">
          <table className="tops-table">
            <thead>
              <tr>
                <th>Pass</th>
                <th>State</th>
                <th>Valid until</th>
                <th>Truck</th>
                <th>Checks</th>
                {canEdit ? <th aria-label="Actions" /> : null}
              </tr>
            </thead>
            <tbody>
              {passes.map((pass) => (
                <tr key={pass._id}>
                  <td>
                    {passKindText(pass.kind)}
                    <span className="tops-mono"> {pass.passNumber || ''}</span>
                  </td>
                  <td className="is-secondary">{pass.state || '—'}</td>
                  <td className="is-secondary">{dayTime(pass.validUpto)}</td>
                  <td className="tops-mono">{pass.vehicleReg || '—'}</td>
                  <td>
                    {passFlags(pass, { tripReg }).map((flag) => (
                      <OpsPill key={flag.text} tone={flag.tone} small>
                        {flag.text}
                      </OpsPill>
                    ))}
                  </td>
                  {canEdit ? (
                    <td>
                      <button type="button" className="tops-link" onClick={() => onEdit(pass)}>
                        Edit
                      </button>{' '}
                      <button
                        type="button"
                        className="tops-link"
                        disabled={verifyM.loading}
                        onClick={() => verify(pass)}
                      >
                        Verify
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <OpsEmpty title="No transit pass on this load" action={add}>
          Only mineral loads need one: a state e-transit pass, the Bihar inter-state pass, or a DAE
          permit for rare earths.
        </OpsEmpty>
      )}
    </OpsCard>
  );
}
