import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsUnavailable from '../shared/OpsUnavailable';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { isNotFound } from '../shared/opsErrors';
import BranchCard from './BranchCard';
import './ewb.css';

/** Columns that divide the card count, so no row is half empty (skill §4.2). */
function columnsFor(count) {
  if (count <= 1) return 1;
  if (count === 2 || count === 4) return 2;
  return 3;
}

/**
 * Each branch GST registration the user may see [48] (§3.3 "Branch strip").
 * A branch-scoped user sees only their branches; the API decides that (§6).
 * In a branch view (`onlyBranchId`) only that branch's card shows and there is
 * nothing to pick; in the enterprise view a card filters the bills (`onSelect`).
 */
export default function BranchStrip({ onlyBranchId = null, selectedId, onSelect, onSynced }) {
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.gstBranches(signal),
    [],
    { scopeKey: 'gst-branches' },
  );
  const all = data?.branches || [];
  const branches = onlyBranchId ? all.filter((b) => String(b._id) === String(onlyBranchId)) : all;

  if (loading && !data) {
    return (
      <OpsCard title="Branch GST setup">
        <OpsSkeleton rows={3} height={28} />
      </OpsCard>
    );
  }
  if (error) {
    return (
      <OpsCard title="Branch GST setup">
        {isNotFound(error) ? (
          <OpsUnavailable what="Branch GST setup is" />
        ) : (
          <OpsError error={error} onRetry={refetch} />
        )}
      </OpsCard>
    );
  }
  if (!branches.length) {
    return (
      <OpsCard title="Branch GST setup">
        {onlyBranchId ? (
          <OpsEmpty title="This location has no GST setup to show">
            Add its GSTIN and e-way bill portal login in Settings › Locations, or switch to All
            locations to see every branch.
          </OpsEmpty>
        ) : (
          <OpsEmpty title="No branch has a GST registration yet">
            Add each branch’s GSTIN and e-way bill portal login in Settings › Locations. Bills are
            pulled for every branch that is set up.
          </OpsEmpty>
        )}
      </OpsCard>
    );
  }
  return (
    <div className="ewb-strip" style={{ '--ewb-cols': columnsFor(branches.length) }}>
      {branches.map((branch) => (
        <BranchCard
          key={branch._id}
          branch={branch}
          selected={String(selectedId) === String(branch._id)}
          onSelect={onSelect}
          onSynced={() => {
            refetch();
            onSynced?.();
          }}
        />
      ))}
    </div>
  );
}
