import { Skeleton } from '@/components/ui/skeleton';
import './tripOps.css';

/** Rows shaped like the content they stand in for (skill §10: never a spinner). */
export default function OpsSkeleton({ rows = 4, height = 36 }) {
  return (
    <div className="tops-skeleton" role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={`row-${index}`} style={{ height, width: '100%' }} />
      ))}
    </div>
  );
}
