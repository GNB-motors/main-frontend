import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import './ewb.css';

/** Ignore a bill with an optional reason [17]. It stays on the list under "Ignored". */
export default function IgnoreEwbDialog({ ewb, busy, onCancel, onConfirm }) {
  const [reason, setReason] = useState('');
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className="max-w-md p-0">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(reason.trim());
          }}
        >
          <DialogHeader>
            <DialogTitle>Ignore e-way bill {ewb.ewbNumber}</DialogTitle>
            <DialogDescription>
              It leaves the review list and stays under Ignored. Nothing is sent to the GST network.
            </DialogDescription>
          </DialogHeader>
          <div className="ewb-dialog-body">
            <div className="tops-field">
              <label htmlFor="ewb-ignore-reason">Reason (optional)</label>
              <input
                id="ewb-ignore-reason"
                aria-label="Reason (optional)"
                className="tops-input"
                maxLength={300}
                value={reason}
                placeholder="e.g. Not our truck, handled by the yard"
                onChange={(event) => setReason(event.target.value)}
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
              disabled={busy}
            >
              {busy ? 'Ignoring…' : 'Ignore bill'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
