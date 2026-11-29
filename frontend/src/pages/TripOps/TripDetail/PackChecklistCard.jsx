import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { isNotFound } from '../shared/opsErrors';
import PackGroup from './PackGroup';
import './tripDetail.css';

/**
 * The document-pack checklist for one load (GET /loads/:id/pack-status):
 * which papers this kind of load needs before gate-out and at delivery,
 * present or missing, and by when. A missing paper is a warning, never a block.
 */
export default function PackChecklistCard({ status, loading, onRetry }) {
  let body;
  if (loading && !status) body = <OpsSkeleton rows={4} height={28} />;
  else if (status?.error) {
    body = isNotFound(status.error) ? (
      <OpsEmpty title="No document pack for this load">
        Set one up under Setup › Document Packs for this material and freight payer.
      </OpsEmpty>
    ) : (
      <OpsError error={status.error} onRetry={onRetry} />
    );
  } else if (status?.skipped) {
    body = (
      <OpsEmpty title="Not checked on this page">
        This trip has more loads than the page checks at once, so this load’s pack is not counted in
        the header. Open the load to check its papers.
      </OpsEmpty>
    );
  } else if (!status) {
    body = <OpsEmpty title="Not checked yet">The pack is checked once the load is saved.</OpsEmpty>;
  } else if (!status.beforeGateOut?.length && !status.atDelivery?.length) {
    body = (
      <OpsEmpty title="This pack lists no papers">Edit it under Setup › Document Packs.</OpsEmpty>
    );
  } else {
    body = (
      <>
        <PackGroup
          title="Before gate-out"
          items={status.beforeGateOut}
          dueBy={status.dueBy?.beforeGateOut}
        />
        <PackGroup title="At delivery" items={status.atDelivery} dueBy={status.dueBy?.atDelivery} />
      </>
    );
  }
  const missing = status && !status.error && !status.skipped ? status.missingCount : null;
  return (
    <OpsCard
      title="Document pack"
      count={missing != null ? `${missing} missing` : null}
      countBad={missing > 0}
      subtitle={
        status?.pack?.name
          ? `${status.pack.name}${status.pack.source === 'DEFAULT' ? ' · starting pack until your own is saved' : ''}`
          : null
      }
    >
      {body}
    </OpsCard>
  );
}
