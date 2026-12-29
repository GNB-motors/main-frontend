import { useDeferredValue, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useApi } from '../../../hooks/useApi';
import AutoTripService from '../../../services/AutoTripService';
import OpsSkeleton from '../shared/OpsSkeleton';
import { day } from '../shared/opsFormat';
import { tripOptionLabel } from './ewbModel';
import './ewb.css';

const DAY_MS = 86400000;

/** Fewer characters than this match half the fleet. */
const MIN_PLATE_CHARS = 4;

/** A few days around the bill date: the trips it can belong to. */
function tripsWindow(ewb) {
  const at = ewb.ewbDate ? new Date(ewb.ewbDate).getTime() : null;
  if (!at || Number.isNaN(at)) return null;
  return {
    from: new Date(at - 3 * DAY_MS).toISOString(),
    to: new Date(at + 5 * DAY_MS).toISOString(),
  };
}

/**
 * Attach a bill to a trip [16] (decision E7: a Fleet org attaches to a trip and
 * its load, no ERP needed). Pick the suggested trip, one of the truck's trips
 * around the bill date, or type a trip key. A bill made before its truck was
 * known names none, so the truck to look for can be typed.
 */
export default function AttachEwbDialog({ ewb, busy, onCancel, onConfirm }) {
  const range = tripsWindow(ewb);
  const [truck, setTruck] = useState(ewb.vehicleNumber || '');
  const search = useDeferredValue(truck.trim());
  const canSearch = Boolean(range) && search.length >= MIN_PLATE_CHARS;
  const { data, loading, error } = useApi(
    (signal) => AutoTripService.list({ search, ...range, limit: 20 }, { signal }),
    [ewb._id, search],
    { enabled: canSearch, scopeKey: `attach:${ewb._id}:${search}` },
  );
  const suggested = ewb.suggestedTrip?.key ? ewb.suggestedTrip : null;
  const trips = (canSearch ? data?.items || [] : []).filter(
    (t) => t.key && t.key !== suggested?.key,
  );
  const [picked, setPicked] = useState(suggested?.key || '');
  const [typed, setTyped] = useState('');
  const tripKey = typed.trim() || picked;

  const option = (key, label) => (
    <button
      key={key}
      type="button"
      className="ewb-trip-option"
      aria-pressed={picked === key && !typed.trim()}
      onClick={() => {
        setPicked(key);
        setTyped('');
      }}
    >
      <span>{label}</span>
    </button>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className="max-w-lg p-0">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (tripKey) onConfirm({ tripKey });
          }}
        >
          <DialogHeader>
            <DialogTitle>Attach e-way bill {ewb.ewbNumber}</DialogTitle>
            <DialogDescription>
              {[ewb.vehicleNumber, ewb.ewbDate ? day(ewb.ewbDate) : null]
                .filter(Boolean)
                .join(' · ') || 'No vehicle or date on this bill'}
              . The bill goes onto the trip’s load; a load is created when the trip has none. It is
              a paper on the trip and never changes the trip itself.
            </DialogDescription>
          </DialogHeader>
          <div className="ewb-dialog-body">
            <div className="tops-field">
              <label htmlFor="ewb-attach-truck">Truck</label>
              <input
                id="ewb-attach-truck"
                aria-label="Truck to look for"
                className="tops-input tops-mono"
                value={truck}
                maxLength={20}
                placeholder="Type the truck number"
                onChange={(event) => {
                  setTruck(event.target.value);
                  // A trip of the truck typed before is no longer on the list.
                  setPicked(suggested?.key || '');
                }}
              />
            </div>
            <div className="ewb-trip-list" role="group" aria-label="Trips this bill can belong to">
              {suggested
                ? option(suggested.key, `Suggested · ${tripOptionLabel(suggested)}`)
                : null}
              {loading ? <OpsSkeleton rows={2} height={34} /> : null}
              {trips.map((trip) => option(trip.key, tripOptionLabel(trip)))}
              {!loading && !suggested && !trips.length ? (
                <p className="tops-card-sub">
                  {error
                    ? 'The truck’s trips could not load. Type the trip key below.'
                    : !range
                      ? 'The bill has no date to look around. Type the trip key below.'
                      : canSearch
                        ? 'No trip of this truck around the bill date. Type the trip key below.'
                        : 'The bill names no truck. Type its number above to see its trips.'}
                </p>
              ) : null}
            </div>
            <div className="tops-field">
              <label htmlFor="ewb-attach-key">Or a trip key</label>
              <input
                id="ewb-attach-key"
                aria-label="Trip key"
                className="tops-input tops-mono"
                value={typed}
                maxLength={200}
                placeholder="Shown on the trip page"
                onChange={(event) => setTyped(event.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <button
              type="button"
              className="tops-btn tops-btn--sm"
              disabled={busy}
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="tops-btn tops-btn--primary tops-btn--sm"
              disabled={busy || !tripKey}
            >
              {busy ? 'Attaching…' : 'Attach to trip'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
