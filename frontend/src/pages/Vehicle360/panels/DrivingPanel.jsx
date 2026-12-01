import { lazy, Suspense, useState } from 'react';
import AttributionPanel from './AttributionPanel';
import DriverAttributionPanel from './DriverAttributionPanel';

// three.js is heavy: it loads only when the owner asks for the model.
const VehicleModel3D = lazy(() => import('../VehicleModel3D'));

/**
 * How this truck is driven: the truck's own attribution (road, load, driver)
 * and the assigned driver's card. Each panel says why when it has no data.
 */
export default function DrivingPanel({ vehicleId, driverId, reg }) {
  const [show3d, setShow3d] = useState(false);

  return (
    <div className="v360-driving">
      <AttributionPanel vehicleId={vehicleId} />
      {driverId ? (
        <DriverAttributionPanel driverId={driverId} />
      ) : (
        <p className="text-dim text-sm">No driver is assigned to this truck, so there is no driver card.</p>
      )}
      <button type="button" className="v360-3d-toggle" onClick={() => setShow3d((v) => !v)}>
        {show3d ? 'Hide 3D model' : 'Show 3D model'}
      </button>
      {show3d ? (
        <Suspense fallback={<div className="text-dim text-sm">Loading the 3D model…</div>}>
          <VehicleModel3D label={`3-D model of ${reg || 'this truck'}`} />
        </Suspense>
      ) : null}
    </div>
  );
}
