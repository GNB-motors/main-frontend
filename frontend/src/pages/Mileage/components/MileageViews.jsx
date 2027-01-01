import { Suspense, lazy } from 'react';
import { Skeleton } from '../../../components/ui/skeleton.jsx';
import { VIEWS_WITH_OWN_KPIS } from '../mileageViews';
import ViewKpiBar from './ViewKpiBar';

// The pre-hub pages, mounted as hub views rather than re-implemented.
const FuelComparisonPage = lazy(() => import('../../FuelComparison/FuelComparisonPage.jsx'));
const ModelComparisonPage = lazy(() => import('../../MileageTracking/ModelComparisonPage.jsx'));

// The tabs that are not open are loaded when they are opened, so the page the
// owner lands on carries neither their code nor their data.
const CompletedCyclesSubtab = lazy(() => import('./CompletedCyclesSubtab'));
const PumpLedgerView = lazy(() => import('./PumpLedgerView'));
const ByTruckMileageView = lazy(() => import('./ByTruckMileageView'));
const TelematicsMileageView = lazy(() => import('./TelematicsMileageView'));
const FillToFillView = lazy(() => import('./FillToFillView'));
const ExpectedFuelView = lazy(() => import('./ExpectedFuelView'));
const FleetRollupView = lazy(() => import('./FleetRollupView'));

const LOADING_CARDS = [
  'Loading summary',
  'Loading distance',
  'Loading fuel',
  'Loading coverage',
].map((label) => ({ label, value: '…', note: 'Loading this view' }));

/** Every view of the hub but the fill list; only the open one is loaded. */
export default function MileageViews({
  view,
  range,
  search,
  kpiTarget,
  toolbarTarget,
  telematics,
  fuelCyclesAllowed,
  plate,
  onOpenDays,
  onOpenCycles,
}) {
  const shared = { range, toolbarTarget };
  const views = {
    completed: () => (
      <CompletedCyclesSubtab
        {...shared}
        searchQuery={search}
        fuelCyclesAllowed={fuelCyclesAllowed}
      />
    ),
    pumps: () => <PumpLedgerView {...shared} searchQuery={search} kpiTarget={kpiTarget} />,
    // Owners and managers read the sensors; everybody else reads the full-tank cycles.
    vehicles: () =>
      telematics ? (
        <TelematicsMileageView
          {...shared}
          {...telematics}
          searchQuery={search}
          onOpenTruck={onOpenDays}
        />
      ) : (
        <ByTruckMileageView {...shared} searchQuery={search} onOpenCycles={onOpenCycles} />
      ),
    fleet: () => <FleetRollupView {...shared} kpiTarget={kpiTarget} />,
    cycles: () => <FillToFillView {...shared} searchQuery={search} onOpenCycles={onOpenCycles} />,
    expected: () => <ExpectedFuelView {...shared} plate={plate} />,
    ecu: () => <FuelComparisonPage {...shared} embedded kpiTarget={kpiTarget} />,
    models: () => <ModelComparisonPage {...shared} embedded kpiTarget={kpiTarget} />,
  };

  return (
    <Suspense
      fallback={
        <>
          {VIEWS_WITH_OWN_KPIS.includes(view) && (
            <ViewKpiBar target={kpiTarget} items={LOADING_CARDS} />
          )}
          <div aria-busy="true" aria-label="Loading this section">
            <Skeleton className="mhub-body-skel" />
          </div>
        </>
      }
    >
      {views[view]?.()}
    </Suspense>
  );
}
