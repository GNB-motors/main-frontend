import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import { useApi } from '../../hooks/useApi';
import OpsError from '../TripOps/shared/OpsError';
import OpsSkeleton from '../TripOps/shared/OpsSkeleton';
import IntelligenceService from './IntelligenceService';
import IntelligenceHome from './IntelligenceHome';

export default function FeatureCoverageTab() {
  const read = useApi((signal) => IntelligenceService.getHome({ signal }), []);
  return (
    <PanelErrorBoundary name="feature-coverage">
      {read.loading && !read.data ? (
        <OpsSkeleton rows={6} />
      ) : read.error && !read.data ? (
        <OpsError error={read.error} onRetry={read.refetch} />
      ) : (
        <>
          {read.error ? <OpsError error={read.error} onRetry={read.refetch} /> : null}
          <IntelligenceHome home={read.data} />
        </>
      )}
    </PanelErrorBoundary>
  );
}
