import { useState } from 'react';
import { toast } from 'react-toastify';
import { useConfirm } from '../../components/ui/confirmContext';
import useMutation from '../../hooks/useMutation';
import { getProfileField } from '../../utils/session.js';
import { addIalertVehicleToFleet } from '../IalertFleet/ialertFleetApi.js';
import { VehicleService } from '../Profile/VehicleService.js';
import { toVehiclePayload } from './fleetCoverageActions.js';
import { truckAction } from './coverageModel.js';

const reasonOf = (err) =>
  err?.response?.data?.message ||
  err?.body?.errors?.[0]?.error ||
  err?.message ||
  'Could not add this vehicle.';

function addTruck(truck) {
  if (truckAction(truck) === 'ialert') return addIalertVehicleToFleet(truck.vin);
  return VehicleService.addVehicle(
    getProfileField('business_ref_id') || null,
    toVehiclePayload(truck),
  );
}

/** Adds one truck, or a selection of them, to the fleet and says what happened. */
export default function useAddTrucks(onAdded) {
  const confirm = useConfirm();
  const one = useMutation(addTruck);
  const bulk = useMutation((trucks) =>
    VehicleService.addBulkVehicles(
      getProfileField('business_ref_id') || null,
      trucks.map(toVehiclePayload),
      {},
    ),
  );
  const [adding, setAdding] = useState(null);
  const [result, setResult] = useState(null);

  const addOne = async (truck) => {
    setAdding(truck);
    try {
      const added = await one.mutate(truck);
      toast.success(
        added?.status === 'skipped'
          ? `${truck.registrationNumber} is already in your fleet`
          : `${truck.registrationNumber} added to your fleet`,
      );
      onAdded();
    } catch (err) {
      toast.error(`${truck.registrationNumber}: ${reasonOf(err)}`);
    } finally {
      setAdding(null);
    }
  };

  /** Resolves to true when the rows were sent. */
  const addMany = async (trucks) => {
    if (!trucks.length) return false;
    const ok = await confirm({
      title: `Add ${trucks.length} vehicle${trucks.length === 1 ? '' : 's'} to your fleet?`,
      body: 'Each one becomes a vehicle record. They cannot be removed again as a group.',
      confirmLabel: `Add ${trucks.length}`,
    });
    if (!ok) return false;
    setResult(null);
    try {
      const response = await bulk.mutate(trucks);
      const summary = response?.data ?? response;
      setResult(summary);
      toast.success(
        `Added ${summary?.createdCount ?? 0} vehicle(s), ${summary?.errors?.length ?? 0} error(s)`,
      );
      onAdded();
      return true;
    } catch (err) {
      toast.error(reasonOf(err));
      return false;
    }
  };

  return {
    addOne,
    adding,
    addMany,
    addingMany: bulk.loading,
    result,
    clearResult: () => setResult(null),
  };
}
