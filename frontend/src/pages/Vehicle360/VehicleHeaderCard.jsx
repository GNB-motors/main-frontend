import { lazy, Suspense, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import useApi from '../../hooks/useApi';
import FleetDataService from '../../services/FleetDataService';
import { formatNum, timeAgo } from '../../utils/formatters';
import { viewOf } from '../../utils/liveView';
import { sendsEngineData } from '../../utils/vehicleSignals';
import { trackLink } from '../../utils/redesign/links';
import { humanise } from '../../lib/vocabulary';
import { pausedLinkFor } from '../../lib/fleetLink';
import { useFleetLink } from '../../contexts/fleetLinkContext';
import { serviceState } from './vehicle360Logic';
import { headerTiles, locationOf, noticeText } from './vehicleHeaderModel';
import TruckIllustration from './TruckIllustration';
import VehicleDetailsSection from './VehicleDetailsSection';
import VehicleAccountBanner from '../LiveTracking/VehicleAccountBanner';
import { vehicleAxles } from './vehicleAxles';
import { vehicleAssemblyOptions } from './models/vehicleAssemblyCatalog';
import { fluidLevels } from './panels/overview/referenceOverviewModel';
import { Skeleton } from '../../components/ui/skeleton';
import OpenChallanBadge from '../Compliance/OpenChallanBadge';
import './panels/overview/referenceOverview.css';
import './vehicleHeaderCard.css';

const VehicleMiniMap = lazy(() => import('./VehicleMiniMap'));
const AddBillPhotoDialog = lazy(() => import('../Mileage/AddBillPhotoDialog'));
const VehicleAssemblyViewer = lazy(() => import('./models/VehicleAssemblyViewer'));

export default function VehicleHeaderCard({
  reg,
  profile,
  onGoTab,
  overview: sharedOverview,
  refreshOverview,
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [fuelLogOpen, setFuelLogOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const {
    fleetMaster: vehicle,
    fleetEdge,
    ialert,
    livePosition,
    health,
    prediction,
    signals,
  } = profile;
  const overview = useApi((signal) => FleetDataService.getVehicleOverview(reg, signal), [reg], {
    enabled: Boolean(reg) && !sharedOverview,
    scopeKey: reg,
    dedupeKey: `vehicle-overview:${reg}`,
  });
  const overviewData = sharedOverview ?? overview.data;
  // With a shared overview the local read is off, so the page's own refetch is
  // what refreshes the header's fuel, DEF and odometer tiles.
  const hasSharedOverview = Boolean(sharedOverview);
  const refreshLocalOverview = overview.refetch;
  const refreshHeader = useCallback(() => {
    if (hasSharedOverview) return refreshOverview?.();
    return refreshLocalOverview();
  }, [hasSharedOverview, refreshLocalOverview, refreshOverview]);
  const [fuel, def] = fluidLevels(overviewData, health, vehicle, ialert);
  const view = viewOf(livePosition);
  const { index: linkIndex } = useFleetLink();
  // The dead login that explains why this truck is silent, whoever its provider is.
  const account = pausedLinkFor(linkIndex, reg, view.lastFixAt);
  const axles = vehicleAxles(vehicle);
  const assemblies = vehicleAssemblyOptions(profile);
  const needsAxleClass = assemblies.length > 1;
  const assembly = needsAxleClass
    ? assemblies.find(({ id }) => preview?.reg === reg && preview.id === id)
    : assemblies[0];
  const illustration = (
    <TruckIllustration
      reg={reg}
      axles={axles ?? assembly?.tractorAxles}
      fuelPercent={fuel.percent}
    />
  );
  const svc = serviceState(prediction, health);
  const make = vehicle?.manufacturer || fleetEdge?.manufacturer;
  const modelName = vehicle?.model || ialert?.vehicleModel || fleetEdge?.vehicleModel;
  const includesMake = make && modelName?.toLowerCase().startsWith(`${make.toLowerCase()} `);
  const model = [includesMake ? null : make, modelName].filter(Boolean).join(' ');
  // Everything else about the truck is said once, under "Vehicle details".
  const descriptor = [model, fleetEdge?.fuelType].filter(Boolean);
  const location = locationOf(livePosition) || 'Position unavailable';
  const motion =
    { moving: 'Moving', stopped: 'Parked', idling: 'Idling', offline: 'Offline' }[view.status] ||
    'Status unavailable';
  const docs = vehicle?.documents;
  const tiles = headerTiles({
    signals,
    overview: overviewData,
    health,
    fuel,
    def,
    service: svc,
    documents: docs,
    driver: profile.assignedDriver,
  });
  return (
    <section className="vhcard">
      <div className="vhcard-top">
        <div>
          <div className="vhcard-identity">
            <h1>{reg}</h1>
            {vehicle?.status ? (
              <span className="vhcard-pill">{humanise(vehicle.status)}</span>
            ) : null}
            <span className="vhcard-pill">
              {motion}
              {view.ignition != null ? ` · ignition ${view.ignition ? 'on' : 'off'}` : ''}
            </span>
          </div>
          <div className="vhcard-descriptor">
            {descriptor.map((text) => (
              <span key={text}>{text}</span>
            ))}
            <button
              type="button"
              onClick={() => setDetailsOpen(!detailsOpen)}
              aria-expanded={detailsOpen}
            >
              {detailsOpen ? 'Hide vehicle details' : 'Vehicle details'}
            </button>
          </div>
        </div>
        <div className="vhcard-actions">
          <button type="button" onClick={() => setFuelLogOpen(true)}>
            Log fuel
          </button>
          <Link className="vhcard-primary" to={trackLink({ reg })}>
            Track live
          </Link>
        </div>
      </div>
      {detailsOpen ? <VehicleDetailsSection profile={profile} reg={reg} /> : null}
      {account ? (
        <div className="vhcard-account">
          <VehicleAccountBanner account={account} />
        </div>
      ) : null}
      <div className="vhcard-notice">
        <span aria-hidden="true">✧</span>
        <p>{noticeText({ signals, view, fuel, documents: docs })}</p>
        {sendsEngineData(signals) === false ? null : (
          <button type="button" onClick={() => onGoTab('telemetry')}>
            Telemetry →
          </button>
        )}
      </div>
      <div className="vhcard-visuals">
        <div className="vhcard-truck">
          {needsAxleClass ? (
            <div className="vhmodel-variant" role="group" aria-label="Preview axle configuration">
              <div>
                <strong>Preview this truck in 3D</strong>
                <span>Axle class unverified. Choose a layout to inspect.</span>
              </div>
              <div className="vhmodel-variant-actions">
                {assemblies.map(({ id, axleLabel }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={assembly?.id === id}
                    onClick={() => setPreview({ reg, id })}
                  >
                    Preview {axleLabel}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {assembly ? (
            <Suspense fallback={illustration}>
              <VehicleAssemblyViewer
                key={`${reg}:${assembly.id}`}
                definition={assembly}
                reg={reg}
                fuel={fuel}
                def={def}
                onRefreshLevels={refreshHeader}
                fallback={illustration}
              />
            </Suspense>
          ) : (
            illustration
          )}
          <div className="vhcard-truck-caption">
            {assembly ? (
              assembly.body &&
              !vehicle?.bodyType?.trim() && (
                <strong className="vhmodel-fitment-note">Trailer fitment unverified</strong>
              )
            ) : (
              <span>
                {axles
                  ? `${axles} axles · recorded configuration`
                  : 'Illustration · axle count not recorded'}
              </span>
            )}
            {vehicle?.bodyType ? <span>Body · {vehicle.bodyType}</span> : null}
            {fuel.capacityL > 0 ? <span>Tank · {formatNum(fuel.capacityL)} L</span> : null}
          </div>
        </div>
        <div className="vhcard-map">
          <div className="vhcard-map-canvas">
            <Suspense fallback={<Skeleton style={{ height: '100%', width: '100%' }} />}>
              <VehicleMiniMap livePosition={livePosition} />
            </Suspense>
          </div>
          <div className="vhcard-map-caption">
            <div>
              <b>{location}</b>
              <span>
                {motion}
                {view.lastFixAt ? ` · ${timeAgo(view.lastFixAt)}` : ''}
              </span>
            </div>
            <Link to={trackLink({ reg })}>Open map →</Link>
          </div>
        </div>
      </div>
      <div className="vhcard-vitals">
        {tiles.map((tile) => (
          <button type="button" key={tile.label} onClick={() => onGoTab(tile.tab)}>
            <span>{tile.label}</span>
            {overview.loading && !overviewData && ['fuel', 'telemetry'].includes(tile.tab) ? (
              <Skeleton style={{ width: '65%', height: 25 }} />
            ) : (
              <strong>{tile.value}</strong>
            )}
            <i style={tile.pct == null ? { background: 'none' } : undefined}>
              {tile.pct != null ? (
                <b style={{ width: `${Math.max(0, Math.min(100, tile.pct))}%` }} />
              ) : null}
            </i>
            <small className={tile.late ? 'vhcard-late' : undefined}>{tile.note}</small>
          </button>
        ))}
      </div>
      <OpenChallanBadge vehicleNumber={reg} />
      {fuelLogOpen ? (
        <Suspense fallback={<span role="status">Opening fuel log…</span>}>
          <AddBillPhotoDialog
            key={reg}
            open
            registrationNumber={reg}
            vehicleId={vehicle?._id || vehicle?.id || ''}
            onOpenChange={setFuelLogOpen}
            onConfirmed={() => refreshHeader()}
          />
        </Suspense>
      ) : null}
    </section>
  );
}
