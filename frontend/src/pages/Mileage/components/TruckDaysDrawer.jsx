import { X } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import EmptyState from '@/components/cluster/EmptyState';
import ErrorCard from '@/components/redesign/ErrorCard';
import { missingSignalsText } from '@/utils/vehicleSignals';
import { useApi } from '../../../hooks/useApi';
import { MileageApi } from '../mileageApi';
import { rangeLabel } from '../mileageDates';
import { sendsDiesel } from '../truckDays';
import TruckDaysTable from './TruckDaysTable';
import TruckDaysTotals from './TruckDaysTotals';
import './truckDays.css';

/**
 * One truck day by day: what it drove, and for every day without data why it is
 * empty. The days add up to the truck's row on the page.
 */
export default function TruckDaysDrawer({ truck = null, range, onClose, onOpenExpected = null }) {
  const plate = truck?.registrationNumber ?? null;
  const { data, loading, error, refetch } = useApi(
    (signal) => MileageApi.telematicsDays(range, plate, signal),
    [plate, range.from, range.to],
    {
      enabled: Boolean(plate),
      scopeKey: JSON.stringify([plate, range.from, range.to]),
    },
  );
  const days = data?.days || [];
  const empty = days.filter((day) => !day.hasData && day.reason !== 'TODAY').length;
  const showDiesel = sendsDiesel(days);
  const boxText = missingSignalsText(truck?.signals);

  return (
    <Sheet
      open={Boolean(plate)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="ui-design tdays w-full !max-w-[520px] gap-0 p-0">
        <SheetHeader className="shrink-0 items-start gap-3">
          <div className="tdays-head">
            <SheetTitle>
              <span className="tmil-plate">{plate}</span>
            </SheetTitle>
            <SheetDescription>
              {rangeLabel(range)}
              {empty ? ` · no data on ${empty} ${empty === 1 ? 'day' : 'days'}` : ''}
            </SheetDescription>
          </div>
          <SheetClose className="pshell-btn" aria-label="Close">
            <X size={16} aria-hidden="true" />
          </SheetClose>
        </SheetHeader>
        <div className="tdays-body">
          {loading && !data ? (
            <div role="status" aria-busy="true" className="tdays-loading">
              <span className="sr-only">Loading the days…</span>
              {['a', 'b', 'c', 'd', 'e', 'f'].map((row) => (
                <Skeleton key={row} className="h-9 w-full" />
              ))}
            </div>
          ) : null}
          {error?.status === 404 ? (
            <EmptyState
              compact
              title="Not available yet"
              hint="The day list comes with the next update."
            />
          ) : null}
          {error && error.status !== 404 ? <ErrorCard error={error} onRetry={refetch} /> : null}
          {data && !error ? (
            <>
              {data.total ? <TruckDaysTotals total={data.total} showDiesel={showDiesel} /> : null}
              {boxText ? <p className="tdays-box">{boxText}.</p> : null}
              {days.length ? (
                <TruckDaysTable days={days} rangeFrom={data.window?.from} showDiesel={showDiesel} />
              ) : (
                <EmptyState compact title="No days in these dates" hint="Pick a wider period." />
              )}
              {onOpenExpected && showDiesel ? (
                <button type="button" className="tdays-link" onClick={() => onOpenExpected(plate)}>
                  Diesel used vs expected →
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
