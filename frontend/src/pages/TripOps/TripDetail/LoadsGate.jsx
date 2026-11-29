import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsUnavailable from '../shared/OpsUnavailable';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { isNotFound } from '../shared/opsErrors';

/**
 * What a tab built on the trip's loads shows before it has a load to show:
 * loading, switched off, failed, or no loads yet (with the way to add one).
 * Renders nothing once there is a load.
 */
export default function LoadsGate({ title, loadsApi, onGoLoads }) {
  if (loadsApi.loading && !loadsApi.data) {
    return (
      <OpsCard title={title}>
        <OpsSkeleton rows={3} />
      </OpsCard>
    );
  }
  if (loadsApi.error) {
    return (
      <OpsCard title={title}>
        {isNotFound(loadsApi.error) ? (
          <OpsUnavailable what="Loads are" />
        ) : (
          <OpsError error={loadsApi.error} onRetry={loadsApi.refetch} />
        )}
      </OpsCard>
    );
  }
  if (!loadsApi.data?.loads?.length) {
    return (
      <OpsCard title={title}>
        <OpsEmpty
          title="Add a load first"
          action={
            <button
              type="button"
              className="tops-btn tops-btn--sm tops-btn--tinted"
              onClick={onGoLoads}
            >
              Go to loads
            </button>
          }
        >
          Papers, parties and the gate timeline belong to a load on this trip.
        </OpsEmpty>
      </OpsCard>
    );
  }
  return null;
}
