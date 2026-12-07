import { useState } from 'react';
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

/** The bill's own truck, a few days around the bill date: the trips it can belong to. */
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
 * around the bill date, or type a trip key.
 */
export default function AttachEwbDialog({ ewb, busy, onCancel, onConfirm }) {
  const range = tripsWindow(ewb);
  const { data, loading, error } = useApi(
    (signal) =>
      AutoTripService.list({ search: ewb.vehicleNumber, ...range, limit: 20 }, { signal }),
    [ewb._id],
    { enabled: Boolean(ewb.vehicleNumber && range), scopeKey: `attach:${ewb._id}` },
  );
  const suggested = ewb.suggestedTrip?.key ? ewb.suggestedTrip : null;
  const trips = (data?.items || []).filter((t) => t.key && t.key !== suggested?.key);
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
            if (tripKey) onConfirm(tripKey);
          }}
        >
          <DialogHeader>
            <DialogTitle>Attach e-way bill {ewb.ewbNumber}</DialogTitle>
            <DialogDescription>
              {[ewb.vehicleNumber, ewb.ewbDate ? day(ewb.ewbDate) : null]
                .filter(Boolean)
                .join(' · ') || 'No vehicle or date on this bill'}
              . The bill goes onto the trip’s load; a load is created when the trip has none.
            </DialogDescription>
          </DialogHeader>
          <div className="ewb-dialog-body">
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
                    : ewb.vehicleNumber
                      ? 'No trip of this truck around the bill date. Type the trip key below.'
                      : 'The bill names no vehicle. Type the trip key below.'}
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
