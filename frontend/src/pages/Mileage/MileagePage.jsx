import ManufacturerFilter from '../../components/filters/ManufacturerFilter';
import useManufacturerFilter from '../../hooks/useManufacturerFilter';
import React, { Suspense, lazy, useDeferredValue, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, ChevronDown, MessageCircle, PenLine, Plus, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import PageShell from '../../components/ui/PageShell';
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { Skeleton } from '../../components/ui/skeleton.jsx';
import HubDateBar from './components/HubDateBar';
import SegmentedChips from './components/SegmentedChips';
import { useActiveBranch } from '../../contexts/BranchContext';
import { useApi } from '../../hooks/useApi';
import { canonicalManufacturer } from '../Profile/vehicleManufacturerOptions';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext';
import { getUserRole } from '../../utils/session.js';
import LiveRefuelTab from './components/LiveRefuelTab';
import MileageKpiBar from './components/MileageKpiBar';
import TelematicsSummaryCards from './components/TelematicsSummaryCards';
import useTelematicsMileage from './useTelematicsMileage';
import RefuelDetailDrawer from './components/RefuelDetailDrawer';
import MileageCyclesDrawer from './components/MileageCyclesDrawer';
import AddBillPhotoDialog from './AddBillPhotoDialog';
import { openDialog, onImported } from './chatUploadStore';
import { createBillQueue } from './billUploadQueue';
import billPhotoService from '../../services/billPhotoService';
import { MileageApi } from './mileageApi';
import { hubRangeFromParams } from './mileageDates';
import './MileagePage.css';

// The pre-hub pages, mounted as hub views rather than re-implemented.
const FuelComparisonPage = lazy(() => import('../FuelComparison/FuelComparisonPage.jsx'));
const ModelComparisonPage = lazy(() => import('../MileageTracking/ModelComparisonPage.jsx'));

// The tabs that are not open are loaded when they are opened, so the page the
// owner lands on carries neither their code nor their data.
const ReconciliationTab = lazy(() => import('./components/ReconciliationTab'));
const CompletedCyclesSubtab = lazy(() => import('./components/CompletedCyclesSubtab'));
const PumpLedgerView = lazy(() => import('./components/PumpLedgerView'));
const ByTruckMileageView = lazy(() => import('./components/ByTruckMileageView'));
const TelematicsMileageView = lazy(() => import('./components/TelematicsMileageView'));
const FillToFillView = lazy(() => import('./components/FillToFillView'));
const ExpectedFuelView = lazy(() => import('./components/ExpectedFuelView'));
const FleetRollupView = lazy(() => import('./components/FleetRollupView'));

/**
 * Which hub surfaces a viewer gets: each view follows the gate of the
 * endpoint it reads, so it is never shown just to 404/403. Most fuel reads are
 * OWNER/MANAGER only; the fill list is open to any signed-in user.
 */
function hubAccess(canAccess, role) {
  const manages = ['OWNER', 'MANAGER'].includes(role);
  const integrity = canAccess('fuelIntegrity') && manages; // records, pump-ledger
  const ecu = canAccess('fuelComparison') && manages; // /api/extension comparisons
  const mileage = canAccess('vehicleActivity'); // model-comparison
  return {
    tabs: {
      live: true,
      reconciliation: integrity || ecu,
      mileage: mileage,
    },
    views: {
      reconciliation: [integrity && 'tank', integrity && 'pumps', ecu && 'ecu', 'flagged'].filter(
        Boolean,
      ),
      mileage: [
        'vehicles',
        'completed',
        'fleet',
        'cycles',
        'models',
        canAccess('fuelModel') && manages && 'expected',
      ].filter(Boolean),
    },
    fleetMileage: mileage,
    fuelCycles: canAccess('autoTrips') && manages, // /api/reports/fuel-cycles
    editBills: mileage && manages, // PUT/DELETE /api/mileage/fuel-log/:id
  };
}

// URL keys stay as they were so old links and redirects keep landing here.
const TABS = [
  { key: 'live', label: 'Fills' },
  { key: 'reconciliation', label: 'Bill checks' },
  { key: 'mileage', label: 'Mileage' },
];

const SUBVIEWS = {
  live: {
    param: 'subtab',
    options: [{ key: 'stream', label: 'Fill records', search: 'Truck, driver, phone or pump' }],
  },
  reconciliation: {
    param: 'view',
    options: [
      { key: 'tank', label: 'Bill vs tank', search: 'Truck number' },
      { key: 'pumps', label: 'Pump ledger', search: 'Pump or highway' },
      { key: 'ecu', label: 'Bill vs engine' },
      { key: 'flagged', label: 'Bills to check', search: 'Truck, driver, phone or pump' },
    ],
  },
  mileage: {
    param: 'view',
    options: [
      { key: 'vehicles', label: 'By truck', search: 'Truck number' },
      { key: 'completed', label: 'Completed cycles', search: 'Truck number' },
      { key: 'cycles', label: 'Reconciled cycles', search: 'Truck number' },
      { key: 'fleet', label: 'Fleet breakdown' },
      { key: 'models', label: 'By model' },
      { key: 'expected', label: 'Used vs expected' },
    ],
  },
};

/** The shape of the hub while the page's own permissions are still loading. */
const HubSkeleton = () => (
  <div className="mhub" aria-busy="true" aria-label="Loading the hub">
    <div className="mhub-kpis">
      {[0, 1, 2, 3].map((tile) => (
        <div className="mhub-kpi" key={tile}>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-14" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
    <Skeleton className="mhub-tab-skel" />
    <Skeleton className="mhub-body-skel" />
  </div>
);

/** The shape of a tab whose code is still on its way. */
const TabSkeleton = () => (
  <div aria-busy="true" aria-label="Loading this section">
    <Skeleton className="mhub-body-skel" />
  </div>
);

export default function MileagePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { canAccess, isEnabled, ready } = useFeatureFlags();
  const role = getUserRole();
  const access = hubAccess(canAccess, role);

  // The hub opens on Mileage; viewers without Mileage access get Fills.
  const defaultTab = access.tabs.mileage ? 'mileage' : 'live';
  const requestedTab = searchParams.get('tab') || defaultTab;
  // Old links to completed cycles were `?subtab=completed`, with or without
  // `tab=live` (Fills used to be the default).
  const oldCompleted =
    (searchParams.get('tab') || 'live') === 'live' && searchParams.get('subtab') === 'completed';
  const oldPerformance = requestedTab === 'performance';
  const targetTab = oldCompleted || oldPerformance ? 'mileage' : requestedTab;
  const activeTab = access.tabs[targetTab] ? targetTab : defaultTab;

  // Preserve existing external links to completed cycles and performance.
  useEffect(() => {
    if (!ready || (!oldCompleted && !oldPerformance) || activeTab !== 'mileage') return;
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'mileage');
    if (oldCompleted) {
      next.delete('subtab');
      next.set('view', 'completed');
    }
    setSearchParams(next, { replace: true });
  }, [ready, oldCompleted, oldPerformance, activeTab, searchParams, setSearchParams]);

  const subview = SUBVIEWS[activeTab];
  const tabOptions =
    activeTab === 'live' && !access.tabs.mileage
      ? [
          ...subview.options,
          { key: 'completed', label: 'Completed cycles', search: 'Truck number' },
        ]
      : subview.options;
  const allowedSubviews = tabOptions.filter(
    (o) => !access.views[activeTab] || access.views[activeTab].includes(o.key),
  );
  const requestedSubview =
    oldCompleted && activeTab === 'mileage' ? 'completed' : searchParams.get(subview.param);
  const active =
    allowedSubviews.find((o) => o.key === requestedSubview) || allowedSubviews[0] || null;
  const activeSubview = active?.key;
  const showFills = activeSubview === 'stream';
  const canUseTelematics = ['OWNER', 'MANAGER'].includes(role);
  const telematics = canUseTelematics && searchParams.get('basis') === 'telematics';
  const reviewQueue = activeSubview === 'flagged';
  const fillFuel = searchParams.get('fillFuel') === 'DIESEL' ? 'DIESEL' : null;

  // One range and one search for every tab; both live in the URL.
  const { manufacturer: requestedMake, setManufacturer } = useManufacturerFilter();
  const { branchId } = useActiveBranch();
  const fleet = useApi((signal) => MileageApi.vehicles(signal), [branchId], {
    enabled: ready,
    scopeKey: branchId,
  });
  const fleetVehicles = Array.isArray(fleet.data) ? fleet.data : [];
  const vehicleMakes = fleetVehicles.map((vehicle) => canonicalManufacturer(vehicle.manufacturer));
  const fleetMakes = [...new Set(vehicleMakes.filter((make) => make && make !== 'UNKNOWN'))].sort();
  // A sole make is a safe default only when it covers every vehicle in this fleet.
  const soleMake =
    fleetMakes.length === 1 && vehicleMakes.every((make) => make === fleetMakes[0])
      ? fleetMakes[0]
      : '';
  const requestedMakes = requestedMake.split(',').filter(Boolean).map(canonicalManufacturer);
  const availableMakes = fleet.data
    ? fleetMakes.filter((make) => requestedMakes.includes(make))
    : requestedMakes;
  const selectedMakes =
    fleet.data && fleetMakes.length <= 2 ? availableMakes.slice(0, 1) : availableMakes;
  const manufacturers = selectedMakes.length > 1 ? selectedMakes.join(',') : '';
  const manufacturer = selectedMakes[0] || soleMake;
  const pickedManufacturer = searchParams.get('viewMake');
  const detailMake = selectedMakes.includes(pickedManufacturer) ? pickedManufacturer : manufacturer;
  const { preset, range: dateRange } = hubRangeFromParams(searchParams);
  const range = { ...dateRange, manufacturer: detailMake };
  const summaryRange = manufacturers ? { ...dateRange, manufacturer: '', manufacturers } : range;
  const telematicsOpen = activeTab === 'mileage' && activeSubview === 'vehicles' && telematics;
  // One read for the top figures and the table while Telematics is open.
  const telematicsFleet = useTelematicsMileage(range, {
    enabled: ready && telematicsOpen,
    branchId,
  });
  const search = searchParams.get('search') || '';
  const deferredSearch = useDeferredValue(search);

  const [drawerDetail, setDrawerDetail] = useState(null);
  useEffect(() => setDrawerDetail(null), [manufacturers, detailMake]);
  // The truck whose fill-to-fill cycles the drawer is showing.
  const [cyclesTruck, setCyclesTruck] = useState(null);
  // Bumped after a bill is edited or deleted so the list and tiles refetch.
  const [refreshKey, setRefreshKey] = useState(0);
  // The photo bill dialog (F11). The by-hand form is still there.
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [billPhotoOpen, setBillPhotoOpen] = useState(false);
  const [billPhotosAvailable, setBillPhotosAvailable] = useState(true);
  const [billUploads, setBillUploads] = useState([]);
  const billQueue = useRef(null);
  // A chat import that finishes while this page is open makes the list refresh.
  useEffect(() => onImported(() => setRefreshKey((key) => key + 1)), []);
  if (!billQueue.current)
    billQueue.current = createBillQueue({
      upload: (args) => billPhotoService.uploadBillCapture(args),
      onChange: setBillUploads,
      onUnavailable: () => {
        setBillPhotosAvailable(false);
        setBillPhotoOpen(false);
        toast.info('Bill photos are not switched on yet');
      },
    });
  const updateParams = (patch, { replace = false } = {}) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next, { replace });
  };

  const openView = (tab, view = null, filters = {}) => {
    setDrawerDetail(null);
    setCyclesTruck(null);
    updateParams({ tab, subtab: null, view, fillStatus: null, fillFuel: null, ...filters });
  };

  const choosePreset = (key) => updateParams({ dates: key, from: null, to: null });
  const changeRange = (patch) => {
    const next = { ...range, ...patch };
    if (!next.from || !next.to || next.from > next.to) return;
    updateParams({ dates: null, from: next.from, to: next.to });
  };

  const searchHint = active?.search;
  const tableControls = (
    <>
      <label className="mhub-field">
        <span>View</span>
        {allowedSubviews.length > 1 ? (
          <select
            value={activeSubview}
            onChange={(e) =>
              openView(activeTab, activeTab === 'live' ? null : e.target.value, {
                subtab: activeTab === 'live' ? e.target.value : null,
                search: null,
              })
            }
          >
            {allowedSubviews.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <select value={activeSubview} disabled>
            <option value={activeSubview}>{active?.label}</option>
          </select>
        )}
      </label>
      {activeTab === 'mileage' && activeSubview === 'vehicles' && canUseTelematics && (
        <SegmentedChips
          ariaLabel="Mileage basis"
          options={[
            { key: 'cycles', label: 'Cycle-based' },
            { key: 'telematics', label: 'Telematics' },
          ]}
          value={telematics ? 'telematics' : 'cycles'}
          onChange={(basis) => {
            setCyclesTruck(null);
            updateParams({ basis: basis === 'telematics' ? basis : null });
          }}
        />
      )}
      {manufacturers && !showFills && !reviewQueue && (
        <label className="mhub-field">
          <span>Breakdown by manufacturer</span>
          <select
            value={detailMake}
            onChange={(event) => updateParams({ viewMake: event.target.value })}
          >
            {selectedMakes.map((make) => (
              <option key={make} value={make}>
                {make}
              </option>
            ))}
          </select>
        </label>
      )}
      {searchHint && (
        <label className="mhub-field mhub-search-field">
          <span>Search records</span>
          <span className="mhub-search">
            <Search size={15} className="mhub-search-icon" aria-hidden />
            <input
              type="search"
              aria-label={searchHint}
              placeholder={searchHint}
              value={search}
              onChange={(e) => updateParams({ search: e.target.value }, { replace: true })}
            />
          </span>
        </label>
      )}
    </>
  );

  return (
    <>
      <PageShell
        className="mileage-hub-page"
        title="Diesel & Mileage"
        actions={
          ready && access.editBills ? (
            <Popover open={addMenuOpen} onOpenChange={setAddMenuOpen}>
              <PopoverTrigger className="pshell-btn pshell-btn--primary">
                <Plus size={15} aria-hidden /> Add fuel record <ChevronDown size={14} aria-hidden />
              </PopoverTrigger>
              <PopoverContent align="end" className="mhub-add-menu" aria-label="Add fuel record">
                <button
                  type="button"
                  className="pshell-btn"
                  onClick={() => {
                    setAddMenuOpen(false);
                    if (billPhotosAvailable) setBillPhotoOpen(true);
                    else toast.info('Bill photos are not switched on yet');
                  }}
                >
                  <Camera size={15} aria-hidden /> Add bill photo
                </button>
                <button
                  type="button"
                  className="pshell-btn"
                  onClick={() => {
                    setAddMenuOpen(false);
                    openDialog();
                  }}
                >
                  <MessageCircle size={15} aria-hidden /> Upload WhatsApp chat
                </button>
                <Link
                  to="/mileage-tracking/new"
                  className="pshell-btn"
                  onClick={() => setAddMenuOpen(false)}
                >
                  <PenLine size={15} aria-hidden /> Enter by hand
                </Link>
              </PopoverContent>
            </Popover>
          ) : null
        }
      >
        {ready ? (
          <div className="mhub">
            {telematicsOpen ? (
              <TelematicsSummaryCards
                vehicles={telematicsFleet.data?.vehicles}
                manufacturer={range.manufacturer}
                loading={telematicsFleet.loading}
              />
            ) : (
              <MileageKpiBar
                key={`kpis-${manufacturers || manufacturer}`}
                range={summaryRange}
                showFleetKmL={access.fleetMileage}
                onOpenPerformance={() => openView('mileage', 'models', { search: null })}
                onOpenSpend={() => openView('live', null, { fillFuel: 'DIESEL', search: null })}
                onOpenCoverage={() =>
                  openView('live', null, {
                    fillStatus: 'unverified',
                    fillFuel: 'DIESEL',
                    search: null,
                  })
                }
                onOpenCheck={() =>
                  openView(
                    access.tabs.reconciliation ? 'reconciliation' : 'live',
                    access.tabs.reconciliation ? 'flagged' : null,
                    {
                      fillStatus: 'flagged',
                      fillFuel: 'DIESEL',
                      search: null,
                    },
                  )
                }
                refreshKey={refreshKey}
              />
            )}

            <div className="manufacturer-scope-row mhub-filters">
              <HubDateBar
                preset={preset}
                range={range}
                onPreset={choosePreset}
                onRange={changeRange}
              />
              <ManufacturerFilter
                value={manufacturers || manufacturer}
                checklist={fleetMakes.length > 2}
                fleetMakes={fleetMakes}
                fleetLoading={fleet.loading}
                fleetError={Boolean(fleet.error)}
                onRetryFleet={fleet.refetch}
                allowAll={!soleMake}
                onChange={(value) => {
                  setDrawerDetail(null);
                  setManufacturer(value);
                }}
              />
            </div>

            <div className="mhub-tabs" role="tablist" aria-label="Section">
              {TABS.filter((t) => access.tabs[t.key]).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.key}
                  className="mhub-tab"
                  aria-controls="mhub-workspace"
                  id={`mhub-tab-${t.key}`}
                  onClick={() => openView(t.key, null, { search: null })}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <section
              key={`workspace-${manufacturers}-${detailMake}`}
              id="mhub-workspace"
              className="mhub-workspace"
              role="tabpanel"
              aria-labelledby={`mhub-tab-${activeTab}`}
            >
              {!showFills && !reviewQueue && <div className="mhub-toolbar">{tableControls}</div>}
              {(showFills || reviewQueue) && (
                <LiveRefuelTab
                  key={activeSubview}
                  range={summaryRange}
                  searchQuery={deferredSearch}
                  fuelType={reviewQueue ? 'DIESEL' : fillFuel}
                  onOpenDrawer={setDrawerDetail}
                  refreshKey={refreshKey}
                  showPriceEstimates={
                    ['OWNER', 'MANAGER'].includes(role) && isEnabled('fleetIntelligence')
                  }
                  priceBranchId={branchId}
                  workspaceControls={tableControls}
                  workspaceStatus={
                    reviewQueue ? 'flagged' : searchParams.get('fillStatus') || 'all'
                  }
                  onWorkspaceStatusChange={
                    reviewQueue
                      ? undefined
                      : (status) => updateParams({ fillStatus: status === 'all' ? null : status })
                  }
                  onWorkspaceFuelChange={
                    reviewQueue ? undefined : (fuel) => updateParams({ fillFuel: fuel })
                  }
                />
              )}
              <Suspense fallback={<TabSkeleton />}>
                {activeSubview === 'completed' && (
                  <CompletedCyclesSubtab
                    range={range}
                    searchQuery={deferredSearch}
                    fuelCyclesAllowed={access.fuelCycles}
                  />
                )}
                {activeTab === 'reconciliation' && activeSubview === 'tank' && (
                  <ReconciliationTab
                    range={range}
                    searchQuery={deferredSearch}
                    onOpenDrawer={setDrawerDetail}
                    refreshKey={refreshKey}
                  />
                )}
                {activeTab === 'reconciliation' && activeSubview === 'pumps' && (
                  <PumpLedgerView range={range} searchQuery={deferredSearch} />
                )}
                {activeTab === 'mileage' &&
                  activeSubview === 'vehicles' &&
                  (telematics ? (
                    <TelematicsMileageView
                      range={range}
                      fleet={telematicsFleet}
                      searchQuery={deferredSearch}
                    />
                  ) : (
                    <ByTruckMileageView
                      range={range}
                      searchQuery={deferredSearch}
                      onOpenCycles={setCyclesTruck}
                    />
                  ))}
                {activeTab === 'mileage' && activeSubview === 'fleet' && (
                  <FleetRollupView range={range} />
                )}
                {activeTab === 'mileage' && activeSubview === 'cycles' && (
                  <FillToFillView
                    range={range}
                    searchQuery={deferredSearch}
                    onOpenCycles={setCyclesTruck}
                  />
                )}
                {activeTab === 'mileage' && activeSubview === 'expected' && (
                  <ExpectedFuelView range={range} />
                )}
                {activeTab === 'reconciliation' && activeSubview === 'ecu' && (
                  <FuelComparisonPage embedded range={range} />
                )}
                {activeTab === 'mileage' && activeSubview === 'models' && (
                  <ModelComparisonPage embedded range={range} />
                )}
              </Suspense>
            </section>
          </div>
        ) : (
          <HubSkeleton />
        )}

        <RefuelDetailDrawer
          detail={drawerDetail}
          onClose={() => setDrawerDetail(null)}
          canEdit={access.editBills}
          onChanged={() => {
            setDrawerDetail(null);
            setRefreshKey((k) => k + 1);
          }}
        />

        <MileageCyclesDrawer
          truck={cyclesTruck}
          range={range}
          onClose={() => setCyclesTruck(null)}
        />

        <AddBillPhotoDialog
          open={billPhotoOpen}
          onOpenChange={setBillPhotoOpen}
          rows={billUploads}
          queue={billQueue.current}
          vehicles={fleetVehicles}
          vehiclesError={fleet.error ? 'The truck list could not be loaded.' : null}
          onRetryVehicles={fleet.refetch}
          onUnavailable={() => {
            setBillPhotosAvailable(false);
            setBillPhotoOpen(false);
            toast.info('Bill photos are not switched on yet');
          }}
        />
      </PageShell>
    </>
  );
}
