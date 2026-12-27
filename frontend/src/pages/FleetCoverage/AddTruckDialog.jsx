import { useState } from 'react';
import { toast } from 'react-toastify';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import useApi from '../../hooks/useApi';
import useMutation from '../../hooks/useMutation';
import { getManufacturerCatalog } from '../../services/manufacturerService';
import { getProfileField } from '../../utils/session.js';
import { LiveTrackingService } from '../LiveTracking/LiveTrackingService.jsx';
import { VehicleService } from '../Profile/VehicleService.js';
import { isAddableRegistration, toVehiclePayload } from './fleetCoverageActions.js';

const FIELD = 'flex flex-col gap-1.5 text-xs font-semibold';
const SELECT =
  'h-9 w-full rounded-[var(--ds-radius-sm)] border border-input bg-card px-2.5 text-sm font-normal';

/** WheelsEye tells neither make nor chassis; its own endpoint links the box to the truck. */
const isWheelseyeOnly = (truck) =>
  Boolean(truck.providers?.wheelseye) && !truck.providers.fleetEdge && !truck.providers.ialert;

const save = ({ truck, values }) => {
  const complete = { ...truck, ...values };
  if (isWheelseyeOnly(truck)) {
    return LiveTrackingService.quickRegisterWheelseye({
      registrationNumber: complete.registrationNumber,
      manufacturer: complete.manufacturer,
      model: complete.model || undefined,
      chassisNumber: complete.vin || undefined,
    });
  }
  return VehicleService.addVehicle(
    getProfileField('business_ref_id') || null,
    toVehiclePayload(complete),
  );
};

/**
 * Adds a truck the GPS account does not fully know: it asks only for what is
 * missing. The VIN goes with it, so the truck is matched to its box even when
 * the maker's portal still has no plate for it.
 */
export default function AddTruckDialog({ truck, onClose, onAdded }) {
  const askPlate = !isAddableRegistration(truck.registrationNumber);
  const askMake = !truck.manufacturer;
  const askModel = !truck.model;
  const modelNeeded = askModel && !isWheelseyeOnly(truck);
  const [plate, setPlate] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const makes = useApi(() => getManufacturerCatalog(), [], { enabled: askMake });
  const mutation = useMutation(save);

  const ready =
    (!askPlate || isAddableRegistration(plate)) &&
    (!askMake || make !== '') &&
    (!modelNeeded || model.trim() !== '');

  const submit = async (event) => {
    event.preventDefault();
    if (!ready || mutation.loading) return;
    const registrationNumber = askPlate ? plate.replace(/\s+/g, '') : truck.registrationNumber;
    try {
      await mutation.mutate({
        truck,
        values: {
          registrationNumber,
          ...(askMake ? { manufacturer: make } : {}),
          ...(askModel ? { model: model.trim() } : {}),
        },
      });
      toast.success(`${registrationNumber} added to your fleet`);
      onAdded();
      onClose();
    } catch {
      // The message is shown in the dialog, next to what the person typed.
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !mutation.loading && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{askPlate ? 'Enter the plate' : 'Add to your fleet'}</DialogTitle>
          <DialogDescription>
            {askPlate
              ? `Your GPS account has no plate for this truck. VIN ${truck.vin || 'not known'}.`
              : `${truck.registrationNumber}: your GPS account does not say everything we need.`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit}>
          <div className="flex flex-col gap-4 px-6 py-4">
            {askPlate ? (
              <label className={FIELD} htmlFor="coverage-truck-plate">
                Registration number
                <Input
                  id="coverage-truck-plate"
                  aria-label="Registration number"
                  value={plate}
                  maxLength={15}
                  autoComplete="off"
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                />
              </label>
            ) : null}
            {askMake ? (
              <label className={FIELD} htmlFor="coverage-truck-make">
                Make
                <select
                  id="coverage-truck-make"
                  aria-label="Make"
                  className={SELECT}
                  value={make}
                  onChange={(e) => setMake(e.target.value)}
                >
                  <option value="">{makes.loading ? 'Loading…' : 'Choose the make'}</option>
                  {(makes.data || []).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {askModel ? (
              <label className={FIELD} htmlFor="coverage-truck-model">
                {modelNeeded ? 'Model' : 'Model (optional)'}
                <Input
                  id="coverage-truck-model"
                  aria-label="Model"
                  value={model}
                  maxLength={60}
                  autoComplete="off"
                  onChange={(e) => setModel(e.target.value)}
                />
              </label>
            ) : null}
            {makes.error ? (
              <p role="alert" className="m-0 text-xs text-[var(--ds-crit)]">
                The list of makes could not be loaded. Close this and try again.
              </p>
            ) : null}
            {mutation.error ? (
              <p role="alert" className="m-0 text-xs text-[var(--ds-crit)]">
                {mutation.error.message || 'Could not add this vehicle. Try again.'}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={mutation.loading} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready || mutation.loading}>
              {mutation.loading ? 'Adding…' : 'Add vehicle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
