import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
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
 */
export default function BranchStrip({ selectedId, onSelect, onSynced }) {
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.gstBranches(signal),
    [],
    { scopeKey: 'gst-branches' },
  );
  const branches = data?.branches || [];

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
          <OpsEmpty title="GST e-way bills are not switched on for your organisation">
            Ask your GNB contact to turn them on.
          </OpsEmpty>
        ) : (
          <OpsError error={error} onRetry={refetch} />
        )}
      </OpsCard>
    );
  }
  if (!branches.length) {
    return (
      <OpsCard title="Branch GST setup">
        <OpsEmpty title="No branch has a GST registration yet">
          Add each branch’s GSTIN and e-way bill portal login in Settings › Locations. Bills are
          pulled for every branch that is set up.
        </OpsEmpty>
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
