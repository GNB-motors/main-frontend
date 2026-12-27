import { lazy, Suspense } from 'react';
import IntelligenceSkeleton from './IntelligenceSkeleton';
import { INSTANCE_TABS } from './intelligenceTabs';

const FeatureCoverageTab = lazy(() => import('./FeatureCoverageTab'));
const IssuesTab = lazy(() => import('./IssuesTab'));
const ReportCardsTab = lazy(() => import('./ReportCardsTab'));
const RunsTab = lazy(() => import('./RunsTab'));
const CruiseTab = lazy(() => import('./CruiseTab'));
const InstancesTab = lazy(() => import('./InstancesTab'));
const MileageDefTab = lazy(() => import('./MileageDefTab'));
const PlacesTab = lazy(() => import('./PlacesTab'));
const IdlingTab = lazy(() => import('./IdlingTab'));
const FuelRiskTab = lazy(() => import('./FuelRiskTab'));
const OverspeedTab = lazy(() => import('./OverspeedTab'));
const DetoursTab = lazy(() => import('./DetoursTab'));
// Performance tabs folded in from the old Performance page (Wave 5). They
// self-fetch the whole fleet over a fixed server window, so they take no
// period/vehicle/driver props.
const PerfVehiclesTab = lazy(() => import('../Performance/VehiclesTab'));
const PerfDriversTab = lazy(() => import('../Performance/DriversTab'));
const LeaderboardsTab = lazy(() => import('../Performance/LeaderboardsTab'));
const DrivingDnaPage = lazy(() => import('../DrivingDna/DrivingDnaPage'));

/** The shape of a tab while its code is still being fetched. */
const TAB_FALLBACK = <IntelligenceSkeleton variant="table" />;

/** What the open view shows. */
export default function IntelligenceTabContent({
  active,
  from,
  to,
  vehicle,
  driver,
  kind,
  headerControl,
  summary,
  issuesRead,
}) {
  if (active === 'coverage')
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <FeatureCoverageTab />
      </Suspense>
    );
  if (active === 'issues') {
    return (
      <Suspense fallback={<IntelligenceSkeleton />}>
        <IssuesTab
          key={`${from}:${to}:${vehicle}:${kind}`}
          read={issuesRead}
          from={from}
          to={to}
          vehicle={vehicle}
          kind={kind}
        />
      </Suspense>
    );
  }
  if (active === 'vehicles' || active === 'drivers') {
    const subject = active === 'vehicles' ? 'vehicle' : 'driver';
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <ReportCardsTab
          key={`${active}:${from}:${to}:${vehicle}:${driver}`}
          subject={subject}
          headerControl={headerControl}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
        />
      </Suspense>
    );
  }
  if (active === 'drivingDna') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <DrivingDnaPage embedded />
      </Suspense>
    );
  }
  if (active === 'runs') {
    return (
      <Suspense fallback={<IntelligenceSkeleton variant="metrics" count={3} />}>
        <RunsTab from={from} to={to} summary={summary} />
      </Suspense>
    );
  }
  if (active === 'mileage') {
    return (
      <Suspense fallback={<IntelligenceSkeleton variant="cards" count={2} />}>
        <MileageDefTab from={from} to={to} vehicle={vehicle} />
      </Suspense>
    );
  }
  if (active === 'places') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <PlacesTab from={from} to={to} />
      </Suspense>
    );
  }
  if (active === 'idling') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <IdlingTab
          key={`idling-${from}-${to}-${vehicle}-${driver}`}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
        />
      </Suspense>
    );
  }
  if (active === 'fuel') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <FuelRiskTab
          key={`fuel-${from}-${to}-${vehicle}-${driver}`}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
        />
      </Suspense>
    );
  }
  if (active === 'overspeed') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <OverspeedTab
          key={`overspeed-${from}-${to}-${vehicle}-${driver}`}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
        />
      </Suspense>
    );
  }
  if (active === 'detours') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <DetoursTab
          key={`detours-${from}-${to}-${vehicle}-${driver}`}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
        />
      </Suspense>
    );
  }
  if (active === 'cruise') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <CruiseTab from={from} to={to} vehicle={vehicle} driver={driver} />
      </Suspense>
    );
  }
  if (active === 'perfVehicles') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <PerfVehiclesTab key={`${from}:${to}`} from={from} to={to} />
      </Suspense>
    );
  }
  if (active === 'perfDrivers') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <PerfDriversTab key={`${from}:${to}`} from={from} to={to} />
      </Suspense>
    );
  }
  if (active === 'leaderboards') {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <LeaderboardsTab />
      </Suspense>
    );
  }
  if (Object.hasOwn(INSTANCE_TABS, active)) {
    return (
      <Suspense fallback={TAB_FALLBACK}>
        <InstancesTab
          key={`${active}-${from}-${to}-${vehicle}-${driver}`}
          kind={INSTANCE_TABS[active]}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
        />
      </Suspense>
    );
  }
  return null;
}
