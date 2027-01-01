import { Skeleton } from '../../../components/ui/skeleton.jsx';

/** The shape of the hub while the page's own permissions are still loading. */
export default function HubSkeleton() {
  return (
    <div className="mhub" aria-busy="true" aria-label="Loading the hub">
      <div className="mhub-kpis">
        {['a', 'b', 'c', 'd'].map((tile) => (
          <div className="mhub-kpi" key={tile}>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-14" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
      <Skeleton className="mhub-tab-skel" />
      <Skeleton className="mhub-body-skel" />
    </div>
  );
}
