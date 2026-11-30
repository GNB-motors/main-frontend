import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsPill from '../shared/OpsPill';
import { day, words } from '../shared/opsFormat';
import { authKindText } from './authForm';
import { authorisationWarning } from './paperModel';
import '../shared/tripOps.css';

/**
 * The truck's nominations, indents and gate passes on one load, each with its
 * validity; one that ends before the truck arrives is flagged.
 */
export default function AuthorisationsCard({ load, arriveBy, canEdit, onEdit }) {
  const list = load?.authorisations || [];
  const edit = canEdit ? (
    <button type="button" className="tops-link" onClick={onEdit}>
      {list.length ? 'Edit →' : 'Add →'}
    </button>
  ) : null;
  return (
    <OpsCard
      title="Authorisation"
      count={list.length || null}
      actions={list.length ? edit : null}
      flush={list.length > 0}
    >
      {list.length ? (
        <div className="tops-table-wrap">
          <table className="tops-table">
            <thead>
              <tr>
                <th>Kind</th>
                <th>Number</th>
                <th>Issued by</th>
                <th>Valid</th>
                <th className="is-num">Qty</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((auth) => {
                const warning = authorisationWarning(auth, { arriveBy });
                return (
                  <tr key={auth._id}>
                    <td>{authKindText(auth.kind)}</td>
                    <td className="tops-mono">{auth.number || '—'}</td>
                    <td className="is-secondary">{auth.issuedBy?.name || '—'}</td>
                    <td className="is-secondary">
                      {auth.validFrom || auth.validUpto
                        ? `${day(auth.validFrom)} – ${day(auth.validUpto)}`
                        : '—'}{' '}
                      {warning ? (
                        <OpsPill tone="warn" small>
                          {warning}
                        </OpsPill>
                      ) : null}
                    </td>
                    <td className="is-num">{auth.qtyAllotted ?? '—'}</td>
                    <td className="is-secondary">{words(auth.status) || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <OpsEmpty title="No authorisation recorded" action={edit}>
          Record the nomination, indent or gate pass that lets this truck into the seller’s site.
        </OpsEmpty>
      )}
    </OpsCard>
  );
}
