import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useApi } from '@/hooks/useApi';
import { trackLink, tripLink } from '@/utils/redesign/links';
import { getFuelCase } from '@/services/FuelChecksService';
import { checkView, doubtsOf } from './fuelChecksModel';
import FuelCaseAnswer from './FuelCaseAnswer';
import FuelDayBalance from './FuelDayBalance';

const FuelLevelChart = lazy(() => import('./FuelLevelChart'));

function CaseLevels({ read, at }) {
  if (read.loading && !read.data) return <p role="status">Loading the tank levels…</p>;
  if (read.error) {
    return (
      <p role="alert">
        Could not load the tank levels.{' '}
        <button type="button" onClick={read.refetch}>
          Try again
        </button>
      </p>
    );
  }
  const levels = read.data?.levels || [];
  if (levels.length < 2) return <p>No tank levels are stored around this time.</p>;
  return (
    <Suspense fallback={<p role="status">Loading the tank levels…</p>}>
      <FuelLevelChart levels={levels} at={at} />
    </Suspense>
  );
}

/**
 * One drop in full: what happened, how sure it is, what to do, and the owner's
 * answer. `caseId` alone is enough, so an alert can open a case of any day.
 */
export default function FuelCheckDrawer({ row: listed, caseId, onClose, onAnswered }) {
  const read = useApi((signal) => getFuelCase(caseId, { signal }), [caseId], {
    enabled: Boolean(caseId),
    scopeKey: `fuel-case:${caseId}`,
  });
  // The list row knows the place, the price and the trip; the case itself knows the rest.
  const check = read.data?.check;
  const row = check
    ? {
        ...listed,
        ...check,
        place: listed?.place ?? check.place,
        trip: listed?.trip ?? check.trip,
        inr: listed?.inr ?? check.inr,
      }
    : listed || null;
  const view = row ? checkView(row) : null;
  const answered = () => {
    read.refetch();
    onAnswered?.();
  };

  return (
    <Sheet open onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="fck-drawer max-w-lg">
        <SheetHeader className="fck-drawer-head">
          <div>
            <SheetTitle>{row?.registrationNumber || 'Fuel check'}</SheetTitle>
            <SheetDescription>
              {view ? `${view.when}, ${view.where}` : 'One drop of the fuel level'}
            </SheetDescription>
          </div>
          <SheetClose aria-label="Close">
            <X size={16} aria-hidden="true" />
          </SheetClose>
        </SheetHeader>
        <div className="fck-drawer-body">
          {!row ? (
            <CaseLevels read={read} />
          ) : (
            <>
              <span className="fck-pill" data-tone={view.tone}>
                {view.label}
              </span>
              <p>{view.text}</p>
              {doubtsOf(row).map((doubt) => (
                <p key={doubt} className="fck-doubt">
                  {doubt}
                </p>
              ))}
              {view.todo ? (
                <p>
                  <strong>To do:</strong> {view.todo}
                </p>
              ) : null}
              {row.day ? (
                <FuelDayBalance day={row.day} />
              ) : (
                <dl className="fck-facts">
                  <div>
                    <dt>Before → after</dt>
                    <dd>{view.levels}</dd>
                  </div>
                  <div>
                    <dt>Litres</dt>
                    <dd>{view.litres}</dd>
                  </div>
                  <div>
                    <dt>Value</dt>
                    <dd>{view.inr}</dd>
                  </div>
                </dl>
              )}
              {caseId ? <CaseLevels read={read} at={row.at} /> : null}
              {caseId && row.canAnswer ? (
                <FuelCaseAnswer
                  key={caseId}
                  caseId={caseId}
                  answer={row.answer}
                  onAnswered={answered}
                />
              ) : null}
              <p className="fck-links">
                {row.day ? null : (
                  <Link to={trackLink({ reg: row.registrationNumber, at: row.at })}>
                    Replay at this time
                  </Link>
                )}
                {row.trip?.id ? <Link to={tripLink(row.trip.id)}>Open the trip</Link> : null}
                <Link to={`/vehicles/${encodeURIComponent(row.registrationNumber)}?tab=fuel`}>
                  Fuel of this truck
                </Link>
              </p>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
