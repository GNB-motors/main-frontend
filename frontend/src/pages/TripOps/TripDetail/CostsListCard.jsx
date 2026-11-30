import { useState } from 'react';
import { toast } from 'react-toastify';
import { useApi } from '../../../hooks/useApi';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsUnavailable from '../shared/OpsUnavailable';
import OpsError from '../shared/OpsError';
import OpsNote from '../shared/OpsNote';
import OpsPill from '../shared/OpsPill';
import OpsSkeleton from '../shared/OpsSkeleton';
import { day, inr, tagText, words } from '../shared/opsFormat';
import { isNotFound, opsErrorMessage } from '../shared/opsErrors';
import '../shared/tripOps.css';

/** Each row keeps its own Idempotency-Key. */
const byCost = { scopeOf: (payload) => payload.costId };

/**
 * Costs added on this trip (GET /costs?tripKey=…): add, edit, delete. A delete
 * leaves an Undo on the card (PATCH { restore: true }); nothing is lost.
 */
export default function CostsListCard({ tripKey, canEdit, onAdd, onEdit, onChanged, refreshKey }) {
  const [deleted, setDeleted] = useState(null);
  const costs = useApi(
    (signal) => TripOpsService.listCosts({ tripKey, limit: 100 }, signal),
    [tripKey, refreshKey],
    { scopeKey: `ops-trip-costs:${tripKey}` },
  );
  const deleteM = useOpsMutation(TripOpsService.deleteTripCost, byCost);
  const restoreM = useOpsMutation(TripOpsService.updateTripCost, byCost);
  const items = costs.data?.items || [];

  async function remove(cost) {
    try {
      await deleteM.mutate({ tripKey, costId: cost._id });
      setDeleted(cost);
      onChanged();
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  }

  async function undo() {
    try {
      await restoreM.mutate({ tripKey, costId: deleted._id, restore: true });
      toast.success('Cost put back');
      setDeleted(null);
      onChanged();
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  }

  const add = canEdit ? (
    <button type="button" className="tops-link" onClick={onAdd}>
      Add cost →
    </button>
  ) : null;

  let body;
  if (costs.loading && !costs.data) body = <OpsSkeleton rows={4} />;
  else if (costs.error) {
    body = isNotFound(costs.error) ? (
      <OpsUnavailable what="Trip costs are" />
    ) : (
      <OpsError error={costs.error} onRetry={costs.refetch} />
    );
  } else if (!items.length) {
    body = (
      <OpsEmpty title="No costs added on this trip" action={add}>
        Add tolls paid in cash, bhatta, hamali, weighbridge, parking or a roadside repair.
      </OpsEmpty>
    );
  } else {
    body = (
      <div className="tops-table-wrap">
        <table className="tops-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>For</th>
              <th>Title</th>
              <th>Paid</th>
              <th className="is-num">Amount</th>
              {canEdit ? <th aria-label="Actions" /> : null}
            </tr>
          </thead>
          <tbody>
            {items.map((cost) => (
              <tr key={cost._id}>
                <td className="is-secondary">{day(cost.expenseDate)}</td>
                <td>{tagText(cost.tags?.[0]) || words(cost.category) || '—'}</td>
                <td className="is-secondary" title={cost.title || undefined}>
                  {cost.title || '—'}
                </td>
                <td className="is-secondary">
                  {[words(cost.paymentMode), cost.paidBy?.name || words(cost.paidBy?.kind)]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </td>
                <td className="is-num">
                  {inr(cost.amount)}
                  {cost.isRefund ? (
                    <>
                      {' '}
                      <OpsPill tone="info" small>
                        Refund
                      </OpsPill>
                    </>
                  ) : null}
                </td>
                {canEdit ? (
                  <td>
                    <button type="button" className="tops-link" onClick={() => onEdit(cost)}>
                      Edit
                    </button>{' '}
                    <button
                      type="button"
                      className="tops-link"
                      disabled={deleteM.loading}
                      onClick={() => remove(cost)}
                    >
                      Delete
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <OpsCard
      title="Costs on this trip"
      count={items.length || null}
      actions={items.length ? add : null}
      flush={items.length > 0}
    >
      {deleted ? (
        <div style={{ padding: items.length ? '0 20px 12px' : 0 }}>
          <OpsNote>
            Deleted {tagText(deleted.tags?.[0]) || 'a cost'} of {inr(deleted.amount)}.{' '}
            <button type="button" className="tops-link" disabled={restoreM.loading} onClick={undo}>
              Undo
            </button>
          </OpsNote>
        </div>
      ) : null}
      {body}
    </OpsCard>
  );
}
