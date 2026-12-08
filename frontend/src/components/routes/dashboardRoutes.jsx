import { Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import RedirectWithState from './RedirectWithState';
import PlacesRedirect from './PlacesRedirect';
import MileageDefRedirect from './MileageDefRedirect';
import TripsRedirect from './TripsRedirect';
import LegacyTripRedirect from './LegacyTripRedirect';
import LegacyReceiptRedirect from './LegacyReceiptRedirect';
import RouteFallback from './RouteFallback';
import FeatureGate from './FeatureGate';
import ReceiptApprovalDetailPage from './lazyReceiptApprovalDetailPage';
import erpRoutes from './erpRoutes';

const ReportsPage = lazy(() => import('../../pages/Reports/ReportsPage.jsx'));
const ProfilePage = lazy(() => import('../../pages/Profile/ProfilePage.jsx'));
const SettingsPage = lazy(() => import('../../pages/Settings/SettingsPage.jsx'));
const FleetEdgeAccountsPage = lazy(() => import('../../pages/Settings/FleetEdgeAccountsPage.jsx'));
const IalertAccountsPage = lazy(() => import('../../pages/Settings/IalertAccountsPage.jsx'));
const IalertFleetPage = lazy(() => import('../../pages/IalertFleet/IalertFleetPage.jsx'));
const DriversPage = lazy(() => import('../../pages/Drivers/DriversPage.jsx'));
const DriverProfilePage = lazy(() => import('../../pages/Drivers/DriverProfilePage.jsx'));
const AddDriverPage = lazy(() => import('../../pages/Drivers/AddDriverPage.jsx'));
const BulkUploadDriversPage = lazy(() => import('../../pages/Drivers/BulkUploadDriversPage.jsx'));
const BulkUploadVehiclesPage = lazy(() => import('../../pages/Profile/BulkUploadVehiclesPage.jsx'));
const DataImportsPage = lazy(() => import('../../pages/DataImports/DataImportsPage.jsx'));
const TripManagementPage = lazy(() => import('../../pages/Trip/TripManagementPage.jsx'));
const TripDetailPage = lazy(() => import('../../pages/Trip/TripDetailPage.jsx'));
const FleetApprovalsPage = lazy(() => import('../../pages/Approvals/ApprovalsPage.jsx'));
const VehiclesPage = lazy(() => import('../../pages/Profile/VehiclesPage.jsx'));
const AddVehiclePage = lazy(() => import('../../pages/Profile/AddVehiclePage.jsx'));
const VehicleDashboardPage = lazy(() => import('../../pages/Profile/VehicleDashboardPage.jsx'));
const ServiceIntelligencePage = lazy(
  () => import('../../pages/Maintenance/ServiceIntelligencePage.jsx'),
);
const AddMaintenancePage = lazy(() => import('../../pages/Maintenance/AddMaintenancePage.jsx'));
const ServiceBillPage = lazy(() => import('../../pages/ServiceBill/ServiceBillPage.jsx'));
const MileagePage = lazy(() => import('../../pages/Mileage/MileagePage.jsx'));
const MileageTrackingVehicleDetail = lazy(
  () => import('../../pages/MileageTracking/MileageTrackingVehicleDetail.jsx'),
);
const MileageFuelLogPage = lazy(() => import('../../pages/MileageTracking/MileageFuelLogPage.jsx'));
const AdBlueLogPage = lazy(() => import('../../pages/MileageTracking/AdBlueLogPage.jsx'));
const AdBlueTrackingPage = lazy(() => import('../../pages/MileageTracking/AdBlueTrackingPage.jsx'));
const MileageIntervalDetailPage = lazy(
  () => import('../../pages/MileageTracking/MileageIntervalDetailPage.jsx'),
);
const LocationPage = lazy(() => import('../../pages/Locations/LocationPage.jsx'));
const AddLocationPage = lazy(() => import('../../pages/Locations/AddLocationPage.jsx'));
// Temporarily hidden; retain the page and its route entries for re-enabling.
// const FuelIntegrityPage = lazy(() => import('../../pages/FuelIntegrity/FuelIntegrityPage.jsx'));
const RouteHubPage = lazy(() => import('../../pages/RouteHub/RouteHubPage.jsx'));
const AutoTripsPage = lazy(() => import('../../pages/AutoTrips/AutoTripsPage.jsx'));
const TripPlansPage = lazy(() => import('../../pages/AutoTrips/TripPlansPage.jsx'));
const AutoTripDetailPage = lazy(() => import('../../pages/AutoTrips/AutoTripDetailPage.jsx'));
// Trip Operations (handoff 2026-11-29 §2): the Fleet › Trip Operations pages.
const EwayBillsPage = lazy(() => import('../../pages/TripOps/EwayBills/EwayBillsPage.jsx'));
const VehicleDowntimePage = lazy(
  () => import('../../pages/TripOps/Downtime/VehicleDowntimePage.jsx'),
);
const TripCostsPage = lazy(() => import('../../pages/TripOps/Costs/TripCostsPage.jsx'));
const TripOpsSetupPage = lazy(() => import('../../pages/TripOps/Setup/TripOpsSetupPage.jsx'));
const ExcursionsPage = lazy(() => import('../../pages/AutoTrips/ExcursionsPage.jsx'));
const ExcursionDetailPage = lazy(() => import('../../pages/AutoTrips/ExcursionDetailPage.jsx'));
const PlaceHubPage = lazy(() => import('../../pages/PlaceHub/PlaceHubPage.jsx'));
// Intelligence — what we worked out about the fleet, good and bad, with the
// reason for every claim. Same guard as /route-hub.
const IntelligencePage = lazy(() => import('../../pages/Intelligence/IntelligencePage.jsx'));
// Tolls — plaza gates on the road network, crossings found on the road-matched
// path, and the estimate-vs-driver-bill cross-check. The API is the role gate.
const TollsPage = lazy(() => import('../../pages/Tolls/TollsPage.jsx'));
const LiveTrackingPage = lazy(() => import('../../pages/LiveTracking/LiveTrackingPage.jsx'));
const OwnerAlertsPage = lazy(() => import('../../pages/OwnerAlerts/OwnerAlertsPage.jsx'));
// Item 26 — the one alert inbox and the usage numbers behind the nav cut.
const AlertInboxPage = lazy(() => import('../../pages/AlertInbox/AlertInboxPage.jsx'));
const FieldAgentFuelPage = lazy(() => import('../../pages/FieldAgentFuel/FieldAgentFuelPage.jsx'));
const FieldAgentFuelUploadPage = lazy(
  () => import('../../pages/FieldAgentFuel/FieldAgentFuelUploadPage.jsx'),
);
const KhataLedgerPage = lazy(() => import('../../pages/KhataLedger/KhataLedgerPage.jsx'));
const KhataLedgerDriverDetailPage = lazy(
  () => import('../../pages/KhataLedger/KhataLedgerDriverDetailPage.jsx'),
);
const KhataLedgerVehicleDetailPage = lazy(
  () => import('../../pages/KhataLedger/KhataLedgerVehicleDetailPage.jsx'),
);
const DailyDigestPage = lazy(() => import('../../pages/DailyDigest/DailyDigestPage.jsx'));
const PapersPage = lazy(() => import('../../pages/Papers/PapersPage.jsx'));
const GstPositionPage = lazy(() => import('../../pages/GstPosition/GstPositionPage.jsx'));
const FleetAlertsPage = lazy(() => import('../../pages/FleetAlerts/FleetAlertsPage.jsx'));
const OptimalSpeedPage = lazy(() => import('../../pages/OptimalSpeed/OptimalSpeedPage.jsx'));
const RefuelAdvisoryPage = lazy(() => import('../../pages/RefuelAdvisory/RefuelAdvisoryPage.jsx'));
const DefLedgerPage = lazy(() => import('../../pages/DefLedger/DefLedgerPage.jsx'));
// Idling and Fuel checks: former Intelligence tabs, now under Fuel Management.
const FuelInsightPage = lazy(() => import('../../pages/FuelInsights/FuelInsightPage.jsx'));
// Idling redesign: overview + spots table, with a full-page spot detail.
const IdlingPage = lazy(() => import('../../pages/Idling/IdlingPage.jsx'));
const IdlingSpotPage = lazy(() => import('../../pages/Idling/IdlingSpotPage.jsx'));
const FleetCoveragePage = lazy(() => import('../../pages/FleetCoverage/FleetCoveragePage.jsx'));
const Vehicle360Page = lazy(() => import('../../pages/Vehicle360/Vehicle360Page.jsx'));
const AccessControlPage = lazy(() => import('../../pages/AccessControl/AccessControlPage.jsx'));
const AssignedEmployeesPage = lazy(
  () => import('../../pages/AccessControl/AssignedEmployeesPage.jsx'),
);
// Compliance / Docs — e-challan ledger (Task 5, plan T5.4).
const ChallansPage = lazy(() => import('../../pages/Compliance/ChallansPage.jsx'));

// Children of the authenticated DashboardLayout route (App.jsx).
const dashboardRoutes = (
  <>
    <Route path="/digest" element={<DailyDigestPage />} />
    {/* The paperwork layer: every paper on the road, and the GST position. */}
    <Route path="/papers" element={<PapersPage />} />
    <Route path="/gst" element={<GstPositionPage />} />
    <Route path="/fleet-alerts" element={<FleetAlertsPage />} />
    <Route path="/idling-console" element={<RedirectWithState to="/idling" />} />
    <Route path="/daily-brief" element={<RedirectWithState to="/digest" />} />
    <Route path="/def-ledger" element={<DefLedgerPage />} />
    <Route path="/def-ledger/log" element={<AdBlueLogPage />} />
    <Route path="/challans" element={<ChallansPage />} />
    {/* Legacy deep link — the challan ledger lives under Compliance / Docs. */}
    <Route path="/vehicle-challans" element={<RedirectWithState to="/challans" />} />
    <Route path="/fleet-coverage" element={<FleetCoveragePage />} />
    <Route path="/route-hub" element={<RouteHubPage />} />
    <Route path="/intelligence" element={<IntelligencePage />} />
    <Route path="/idling" element={<IdlingPage />} />
    <Route path="/idling/spot/:spotId" element={<IdlingSpotPage />} />
    <Route path="/fuel-checks" element={<FuelInsightPage tab="fuel" />} />
    <Route path="/mileage-def" element={<MileageDefRedirect />} />
    <Route
      path="/route-intelligence"
      element={<RedirectWithState to="/route-hub?tab=intelligence" />}
    />
    <Route path="/optimal-speed" element={<OptimalSpeedPage />} />
    <Route path="/refuel-advisory" element={<RefuelAdvisoryPage />} />
    <Route path="/driving-dna" element={<RedirectWithState to="/intelligence?tab=drivingDna" />} />
    {/* The Performance page was folded into the Intelligence page's Performance
        section; its old URL lands on that section. */}
    <Route
      path="/performance"
      element={<RedirectWithState to="/intelligence?tab=perfVehicles" />}
    />
    <Route path="/vehicles/:registrationNumber" element={<Vehicle360Page />} />
    <Route path="/reports" element={<ReportsPage />} />
    {/* <Route path="/fuel-integrity" element={<FuelIntegrityPage />} /> */}
    <Route path="/fuel-integrity" element={<RedirectWithState to="/mileage" />} />
    <Route
      path="/approvals"
      element={
        <Suspense fallback={<RouteFallback label="Loading approvals…" />}>
          <FleetApprovalsPage />
        </Suspense>
      }
    />
    <Route
      path="/approvals/whatsapp/:id"
      element={
        <Suspense fallback={<RouteFallback label="Loading the approval…" />}>
          <ReceiptApprovalDetailPage />
        </Suspense>
      }
    />
    {/* WhatsApp Approvals became the WhatsApp tab of Approvals */}
    <Route
      path="/whatsapp-approvals"
      element={<RedirectWithState to="/approvals?type=whatsapp" />}
    />
    <Route path="/whatsapp-approvals/:id" element={<LegacyReceiptRedirect />} />
    <Route path="/route-deviation" element={<RedirectWithState to="/route-hub?tab=deviation" />} />
    <Route path="/route-replay" element={<RedirectWithState to="/route-hub?tab=replay" />} />
    <Route
      path="/route-profitability"
      element={<RedirectWithState to="/route-hub?tab=profitability" />}
    />
    <Route path="/overspeed" element={<RedirectWithState to="/intelligence?tab=overspeed" />} />
    {/* Deprecated / hidden routes redirect cleanly so no blank screens appear */}
    <Route path="/hotspots" element={<RedirectWithState to="/fuel-checks" />} />
    <Route path="/places" element={<PlacesRedirect />} />
    <Route path="/place-hub" element={<PlaceHubPage />} />
    <Route
      path="/tolls"
      element={
        <FeatureGate flag="tolls" name="Tolls">
          <TollsPage />
        </FeatureGate>
      }
    />
    {/* Trip Operations follows trip access: no feature gate (tripOpsAccess.js). */}
    <Route path="/trip-ops/eway-bills" element={<EwayBillsPage />} />
    <Route path="/trip-ops/downtime" element={<VehicleDowntimePage />} />
    <Route path="/trip-ops/costs" element={<TripCostsPage />} />
    <Route path="/trip-ops/setup" element={<TripOpsSetupPage />} />
    <Route path="/live-tracking" element={<LiveTrackingPage />} />
    <Route path="/owner-alerts" element={<OwnerAlertsPage />} />
    {/* Item 26.5: ONE inbox over the scattered alert sources. The pages it reads
        from are all still mounted below and keep working unchanged. */}
    <Route path="/alert-inbox" element={<AlertInboxPage />} />
    {/* App Usage reports the current organization's page opens. The sidebar
        entry and summary API are restricted to owners and managers. */}
    {/* App usage moved to the superadmin page (organization by organization). */}
    <Route path="/usage" element={<RedirectWithState to="/" />} />
    <Route path="/geofence" element={<RedirectWithState to="/live-tracking" />} />
    <Route path="/geofence/zones" element={<RedirectWithState to="/live-tracking" />} />
    <Route path="/geofence-zones" element={<RedirectWithState to="/live-tracking" />} />
    <Route path="/geofence/alerts" element={<RedirectWithState to="/live-tracking" />} />
    {/* Field Agent Fuel deprecated -> the Field agent tab of Approvals */}
    <Route
      path="/field-agent-fuel"
      element={<RedirectWithState to="/approvals?type=field-agent" />}
    />
    <Route
      path="/field-agent-fuel/new"
      element={<RedirectWithState to="/approvals?type=field-agent" />}
    />
    {/* Fleet Intelligence Routes */}
    <Route path="/route-hub" element={<RouteHubPage />} />
    <Route path="/drivers" element={<DriversPage />} />
    <Route path="/drivers/:id" element={<DriverProfilePage />} />
    {/* Truck ↔ driver assignment lives on each employee's page. */}
    <Route
      path="/vehicle-assignments"
      element={<RedirectWithState to="/khata-ledger?tab=assignments" />}
    />
    <Route path="/access-control" element={<AccessControlPage />} />
    <Route path="/access-control/assigned-employees" element={<AssignedEmployeesPage />} />
    <Route path="/drivers/add" element={<AddDriverPage />} />
    <Route path="/drivers/bulk-upload" element={<BulkUploadDriversPage />} />
    <Route path="/trip-management" element={<TripManagementPage />} />
    <Route path="/trip-management/trip/:id" element={<TripDetailPage />} />
    {/* The old weight-slip trip form was retired with its backend; adding a trip now happens on the Trips page. */}
    <Route path="/trip/new" element={<RedirectWithState to="/auto-trips?new=manual" />} />
    <Route path="/trip/:tripId" element={<LegacyTripRedirect />} />
    <Route path="/trips/:id" element={<TripsRedirect />} />
    {/* Fuel Management Routes */}
    <Route path="/mileage" element={<MileagePage />} />
    <Route path="/fuel-ledger" element={<RedirectWithState to="/mileage?tab=live" />} />
    {/* <Route path="/fuel-integrity" element={<FuelIntegrityPage />} /> */}
    <Route path="/def-ledger" element={<DefLedgerPage />} />
    <Route path="/def-ledger/log" element={<AdBlueLogPage />} />
    {/* Backward-compatibility redirects for unified Mileage */}
    <Route path="/refuel-logs" element={<RedirectWithState to="/mileage?tab=live" />} />
    <Route path="/mileage-tracking" element={<RedirectWithState to="/mileage?tab=performance" />} />
    {/* Drill-downs the hub's tables link to */}
    <Route path="/mileage-tracking/vehicle/:vehicleId" element={<MileageTrackingVehicleDetail />} />
    <Route path="/mileage-tracking/new" element={<MileageFuelLogPage />} />
    <Route path="/mileage-tracking/:id" element={<MileageIntervalDetailPage />} />
    <Route
      path="/fuel-comparison"
      element={<RedirectWithState to="/mileage?tab=reconciliation&view=ecu" />}
    />
    <Route path="/adblue-tracking" element={<RedirectWithState to="/def-ledger" />} />
    <Route path="/adblue-tracking/new" element={<RedirectWithState to="/def-ledger/log" />} />
    <Route
      path="/model-comparison"
      element={<RedirectWithState to="/mileage?tab=performance&view=models" />}
    />
    <Route
      path="/expected-mileage"
      element={<RedirectWithState to="/mileage?tab=performance&view=models" />}
    />
    <Route path="/def-tracking" element={<RedirectWithState to="/def-ledger" />} />
    <Route path="/fuel-bills" element={<RedirectWithState to="/mileage?tab=live" />} />
    <Route path="/fuel-spend" element={<RedirectWithState to="/mileage?tab=live" />} />
    <Route path="/profile" element={<ProfilePage />} />
    <Route path="/vehicles" element={<VehiclesPage />} />
    <Route path="/vehicles/dashboard" element={<VehicleDashboardPage />} />
    <Route path="/vehicles/service-intelligence" element={<ServiceIntelligencePage />} />
    {/* D3 (00_PLAN item 19) — service done, where's the bill? */}
    <Route path="/vehicles/service-bills" element={<ServiceBillPage />} />
    <Route
      path="/vehicles/service-intelligence/add-service"
      element={<AddMaintenancePage recordType="SERVICE" />}
    />
    <Route
      path="/vehicles/service-intelligence/add-repair"
      element={<AddMaintenancePage recordType="REPAIR" />}
    />
    <Route path="/vehicles/add" element={<AddVehiclePage />} />
    <Route path="/vehicles/bulk-upload" element={<BulkUploadVehiclesPage />} />
    {/* CSV bulk import for drivers, driver↔vehicle assignments and vehicle
        master fields (plan item 16). Dry run first; /apply is explicit. */}
    <Route path="/data-imports" element={<DataImportsPage />} />
    <Route path="/warehouses" element={<RedirectWithState to="/auto-trips" />} />
    <Route path="/auto-trips" element={<AutoTripsPage />} />
    {/* The Oil & Average report lives on the Reports page now. */}
    <Route
      path="/auto-trips/oil-average"
      element={<RedirectWithState to="/reports?report=oilAverage" />}
    />
    <Route path="/auto-trips/excursions" element={<ExcursionsPage />} />
    <Route path="/auto-trips/excursions/:id" element={<ExcursionDetailPage />} />
    <Route
      path="/auto-trips/approvals"
      element={<RedirectWithState to="/approvals?type=trips" />}
    />
    <Route path="/auto-trips/plans" element={<TripPlansPage />} />
    <Route path="/auto-trips/:id" element={<AutoTripDetailPage />} />
    <Route path="/khata-ledger" element={<KhataLedgerPage />} />
    {erpRoutes}

    <Route path="/khata-ledger/drivers/:id" element={<KhataLedgerDriverDetailPage />} />
    <Route path="/khata-ledger/trucks/:id" element={<KhataLedgerVehicleDetailPage />} />
    <Route path="/locations" element={<LocationPage />} />
    <Route path="/locations/add" element={<AddLocationPage />} />
    <Route path="/settings" element={<SettingsPage />} />
    <Route path="/settings/fleetedge-accounts" element={<FleetEdgeAccountsPage />} />
    <Route path="/settings/ialert-accounts" element={<IalertAccountsPage />} />
    <Route path="/ialert/vehicles" element={<IalertFleetPage />} />
  </>
);

export default dashboardRoutes;
