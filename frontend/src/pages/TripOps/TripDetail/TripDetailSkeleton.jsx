import { Skeleton } from '../../../components/ui/skeleton';

export default function TripDetailSkeleton({ canEdit = false }) {
  return (
    <div className="tdx-stack" role="status" aria-label="Loading trip details" aria-busy="true">
      <span className="sr-only">Loading trip details…</span>
      <div className="tdx-head" aria-hidden="true">
        <div className="tdx-head-top">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Skeleton className="h-8 w-44" />
              <Skeleton className="h-6 w-24" />
            </div>
            <Skeleton className="h-4 w-full max-w-md" />
          </div>
          {canEdit ? (
            <div className="flex gap-2">
              <Skeleton className="h-10 w-28" />
              <Skeleton className="h-10 w-32" />
            </div>
          ) : null}
        </div>
        <div className="tdx-kpis" style={{ '--tdx-tiles': 6 }}>
          {['loads', 'tonnes', 'freight', 'costs', 'margin', 'papers'].map((key) => (
            <div
              key={key}
              className="grid gap-2 border-r border-[var(--ui-line)] px-5 py-4 last:border-r-0"
            >
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-1 w-full" />
              <Skeleton className="h-3 w-full max-w-32" />
            </div>
          ))}
        </div>
      </div>
      <div className="tops-tabs" aria-hidden="true">
        {['overview', 'loads', 'papers', 'parties', 'costs'].map((key) => (
          <Skeleton key={key} className="m-1 h-7 w-20 shrink-0" />
        ))}
      </div>
      <div className="atx-card p-4" aria-hidden="true">
        <Skeleton className="mb-4 h-4 w-44" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {['distance', 'loaded', 'empty', 'diesel', 'mileage'].map((key) => (
            <div key={key} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      </div>
      <div className="atx-facts tdx-facts" aria-hidden="true">
        {['departure', 'arrival', 'run', 'time', 'driver', 'cost'].map((key) => (
          <div key={key} className="atx-fact">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-3 w-40 max-w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-[var(--ui-r-card)]" aria-hidden="true" />
    </div>
  );
}
