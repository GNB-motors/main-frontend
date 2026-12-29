import { useState } from 'react';
import { toast } from 'react-toastify';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import { opsErrorMessage } from '../shared/opsErrors';
import '../shared/tripOps.css';
import './tripDetail.css';

const EXTEND_REASONS = ['Natural calamity', 'Law and order', 'Transshipment', 'Accident', 'Other'];

/**
 * Part-B update (the truck changed) or a validity extension for one e-way bill.
 * Both are sent to the GST network in the background and never hold up the
 * trip; the bill's row shows the result. Extension may answer NOT_AVAILABLE
 * until the provider's path is confirmed — the page says so plainly.
 */
export default function EwbActionDialog({ action, load, ewb, tripReg, onClose, onSaved }) {
  const [vehicleReg, setVehicleReg] = useState(tripReg || '');
  const [reason, setReason] = useState(EXTEND_REASONS[0]);
  const partB = action === 'partB';
  const sendM = useOpsMutation(partB ? TripOpsService.updatePartB : TripOpsService.extendEwb);

  async function submit(event) {
    event.preventDefault();
    try {
      const res = await sendM.mutate(
        partB
          ? { id: load._id, ewbId: ewb._id, vehicleReg: vehicleReg.trim() }
          : { id: load._id, ewbId: ewb._id, reason },
      );
      const extend = partB ? null : res?.ewb?.extend;
      if (extend?.status === 'UNCONFIRMED') {
        toast.warn(
          'The portal answered but gave no new end date. Check the bill on the portal before the truck moves on.',
        );
      } else if (extend?.status === 'FAILED') {
        toast.error(`The bill was not extended: ${extend.error || 'no reason given'}`);
      } else if (extend?.status === 'NOT_AVAILABLE') {
        toast.info(
          'Extending through the GST network is not available yet. Extend it on the e-way bill portal; the new validity arrives with the next pull.',
        );
      } else {
        toast.success(
          partB ? 'Part-B update sent. Its status shows on the bill.' : 'Extension asked for.',
        );
      }
      onSaved();
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent className="max-w-md">
        <form className="tdx-dialog" onSubmit={submit} noValidate>
          <DialogTitle>{partB ? 'Update Part-B' : 'Extend validity'}</DialogTitle>
          <DialogDescription className="tdx-dialog-sub">
            {partB
              ? `E-way bill ${ewb.number} names ${ewb.vehicleOnEwb || 'another truck'}. Send the truck that is carrying it now.`
              : `E-way bill ${ewb.number} is valid until it shows on the bill. Ask for more time before it runs out.`}
          </DialogDescription>
          <div className="tops-form">
            {partB ? (
              <div className="tops-field tops-field--wide">
                <label htmlFor="tdx-partb-vehicle">Truck now carrying the load</label>
                <input
                  id="tdx-partb-vehicle"
                  aria-label="Truck now carrying the load"
                  className="tops-input"
                  value={vehicleReg}
                  onChange={(event) => setVehicleReg(event.target.value)}
                />
              </div>
            ) : (
              <div className="tops-field tops-field--wide">
                <label htmlFor="tdx-extend-reason">Reason</label>
                <select
                  id="tdx-extend-reason"
                  aria-label="Reason"
                  className="tops-select"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                >
                  {EXTEND_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="tops-form-actions">
              <button type="button" className="tops-btn tops-btn--sm" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="tops-btn tops-btn--sm tops-btn--primary"
                disabled={sendM.loading || (partB && !vehicleReg.trim())}
              >
                {sendM.loading ? 'Sending…' : partB ? 'Send Part-B' : 'Ask to extend'}
              </button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
