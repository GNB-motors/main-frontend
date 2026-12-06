import { useMutation } from '../../hooks/useMutation';
import { addWheelseyeTruckToVehicles } from './wheelseyeFleetService.js';

/**
 * A WheelsEye truck that is not in Vehicles. WheelsEye never sends a chassis
 * number, so the truck is added by its plate alone (backend #826).
 */
export default function AddWheelseyeTruck({ plate }) {
  const add = useMutation((reg, { signal }) => addWheelseyeTruckToVehicles(reg, { signal }));

  if (add.data) {
    return <p className="vc-unlisted">Added to Vehicles.</p>;
  }
  return (
    <div className="vc-unlisted vc-add-vehicle">
      <span>Not in your Vehicles list.</span>
      <button
        type="button"
        aria-label={`Add ${plate} to Vehicles`}
        disabled={add.loading}
        onClick={() =>
          add.mutate(plate).catch(() => {
            // The failure is already in add.error and shown below.
          })
        }
      >
        {add.loading ? 'Adding…' : 'Add to Vehicles'}
      </button>
      {add.error ? (
        <span role="alert">{add.error.displayMessage || 'Could not add this truck.'}</span>
      ) : null}
    </div>
  );
}
