import { Card, CardContent } from '../../components/ui/card';
import { Skeleton } from '../../components/ui/skeleton';

/** A plain figure in the shared card style. */
function KpiTile({ label, loading, value, unit = null, title }) {
  return (
    <Card role="group" aria-label={label} title={title}>
      <CardContent className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <span className="text-2xl font-semibold tabular-nums">
            {value}
            {unit ? (
              <small className="ml-1.5 text-sm font-normal text-muted-foreground">{unit}</small>
            ) : null}
          </span>
        )}
      </CardContent>
    </Card>
  );
}

export default KpiTile;
