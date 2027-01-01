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
import TripOpsService from '../../../services/TripOpsService';
import OpsSkeleton from '../shared/OpsSkeleton';
import { opsErrorMessage } from '../shared/opsErrors';
import { loadOptionLabel } from './ewbModel';
import './ewb.css';

const NEW_LOAD = 'new';

/**
 * The trip has several loads, so a person says which one the bill belongs to —
 * or that it is a load of its own. The server never guesses: a bill on the
 * wrong load counts its tonnes and freight there.
 */
export default function PickLoadDialog({ ewb, tripKey, busy, onCancel, onConfirm }) {
  const [picked, setPicked] = useState(null); // a load id, or NEW_LOAD
  const { data, loading, error } = useApi(
    (signal) => TripOpsService.tripLoads(tripKey, signal),
    [tripKey],
    { scopeKey: `ewb-pick-load:${tripKey}` },
  );
  const loads = data?.loads || [];
  const option = (id, label) => (
    <button
      key={id}
      type="button"
      className="ewb-trip-option"
      aria-pressed={picked === id}
      onClick={() => setPicked(id)}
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
            if (picked)
              onConfirm(picked === NEW_LOAD ? { tripKey, newLoad: true } : { loadId: picked });
          }}
        >
          <DialogHeader>
            <DialogTitle>Which load is e-way bill {ewb.ewbNumber} for?</DialogTitle>
            <DialogDescription>This trip has more than one load.</DialogDescription>
          </DialogHeader>
          <div className="ewb-dialog-body">
            <div className="ewb-trip-list" role="group" aria-label="Loads on this trip">
              {loading && !data ? <OpsSkeleton rows={2} height={34} /> : null}
              {error ? <p className="tops-card-sub">{opsErrorMessage(error)}</p> : null}
              {loads.map((load, index) => option(load._id, loadOptionLabel(load, index)))}
              {option(NEW_LOAD, 'A new load for this bill')}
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
              disabled={busy || !picked}
            >
              {busy ? 'Attaching…' : 'Attach to load'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
