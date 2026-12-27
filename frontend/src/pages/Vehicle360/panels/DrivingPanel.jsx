import { Link } from 'react-router-dom';
import { lazy, Suspense, useState } from 'react';
import FairDnaPanel from '../../DrivingDna/FairDnaPanel';
import VehicleDnaScore from '../../DrivingDna/VehicleDnaScore';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import AttributionPanel from './AttributionPanel';
import DriverAttributionPanel from './DriverAttributionPanel';
import { sendsEngineData } from '../../../utils/vehicleSignals';

// three.js is heavy: it loads only when the owner asks for the model.
const VehicleModel3D = lazy(() => import('../VehicleModel3D'));

/**
 * How this truck is driven: the truck's own attribution (road, load, driver)
 * and the assigned driver's card. Each panel says why when it has no data.
 *
 * All of them are computed from engine readings. A box that never sent one gets
 * one line instead of four panels that will stay empty.
 */
export default function DrivingPanel({ vehicleId, driverId, reg, signals }) {
  const [show3d, setShow3d] = useState(false);

  return (
    <div className="v360-driving">
      {sendsEngineData(signals) === false ? (
        <p className="text-dim text-sm">
          Driving scores need speed, engine and fuel readings, and this GPS box does not send them.
        </p>
      ) : (
        <>
          <PanelErrorBoundary name="vehicle-dna-score">
            <VehicleDnaScore vehicleId={vehicleId} />
          </PanelErrorBoundary>
          <PanelErrorBoundary name="vehicle-fair-dna">
            <FairDnaPanel kind="vehicle" subjectId={vehicleId} label={reg} />
          </PanelErrorBoundary>
          <AttributionPanel vehicleId={vehicleId} />
          {driverId ? (
            <div className="ir-stack">
              <Link
                className="ir-link"
                to={`/intelligence?tab=drivingDna&view=fair&kind=driver&subject=${encodeURIComponent(
                  driverId,
                )}`}
              >
                Compare the assigned driver on the same roads →
              </Link>
              <DriverAttributionPanel driverId={driverId} />
            </div>
          ) : (
            <p className="text-dim text-sm">
              No driver is assigned to this truck yet, so there is no driver card.
            </p>
          )}
        </>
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
