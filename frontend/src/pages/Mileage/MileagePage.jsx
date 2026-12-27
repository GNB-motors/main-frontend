import ManufacturerFilter from '../../components/filters/ManufacturerFilter';
import useManufacturerFilter from '../../hooks/useManufacturerFilter';
import React, { Suspense, lazy, useDeferredValue, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Camera,
  Boxes,
  ChartNoAxesCombined,
  ChevronDown,
  CircleCheck,
  Fuel,
  Gauge,
  ListChecks,
  MapPin,
  MessageCircle,
  PenLine,
  Plus,
  ReceiptText,
  Scale,
  Search,
  Truck,
} from 'lucide-react';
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
import ViewKpiBar from './components/ViewKpiBar';
import TelematicsSummaryCards from './components/TelematicsSummaryCards';
import useTelematicsMileage from './useTelematicsMileage';
import RefuelDetailDrawer from './components/RefuelDetailDrawer';
import MileageCyclesDrawer from './components/MileageCyclesDrawer';
import TruckDaysDrawer from './components/TruckDaysDrawer';
import AddBillPhotoDialog from './AddBillPhotoDialog';
import { openDialog, onImported } from './chatUploadStore';
import { createBillQueue } from './billUploadQueue';
import billPhotoService from '../../services/billPhotoService';
import { MileageApi } from './mileageApi';
import { hubRangeFromParams } from './mileageDates';
import './MileagePage.css';
import '../../components/ui/designScope.css';
import './MileageWorkspace.css';

// The pre-hub pages, mounted as hub views rather than re-implemented.
const FuelComparisonPage = lazy(() => import('../FuelComparison/FuelComparisonPage.jsx'));
const ModelComparisonPage = lazy(() => import('../MileageTracking/ModelComparisonPage.jsx'));

// The tabs that are not open are loaded when they are opened, so the page the
// owner lands on carries neither their code nor their data.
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
  const integrity = canAccess('fuelIntegrity') && manages; // pump-ledger
  const ecu = canAccess('fuelComparison') && manages; // /api/extension comparisons
  const mileage = canAccess('vehicleActivity'); // model-comparison
  return {
    tabs: {
      live: true,
      mileage: mileage,
    },
    views: {
      live: ['stream', integrity && 'pumps', ecu && 'ecu', !mileage && 'completed'].filter(Boolean),
      mileage: [
        'vehicles',
        'completed',
        // Hidden for now (2026-12-19): Reconciled cycles + Fleet breakdown read thin,
        // badly covered data; By model is already in By truck's chart view.
        // Old ?view= links fall back to By truck. Restore by uncommenting here
        // and in SUBVIEWS below.
        // 'fleet',
        // 'cycles',
        // 'models',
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
  { key: 'mileage', label: 'Mileage', icon: Gauge },
  { key: 'live', label: 'Fills', icon: Fuel },
];

const VIEW_ICONS = {
  stream: ReceiptText,
  pumps: MapPin,
  ecu: Scale,
  vehicles: Truck,
  completed: CircleCheck,
  cycles: ListChecks,
  fleet: ChartNoAxesCombined,
  models: Boxes,
  expected: Gauge,
};

function handleSectionKeyDown(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
  const current = tabs.indexOf(event.target.closest('[role="tab"]'));
  if (current < 0) return;
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? tabs.length - 1
        : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  event.preventDefault();
  tabs[next].focus();
  tabs[next].click();
}

const SUBVIEWS = {
  live: {
    param: 'subtab',
    options: [
      { key: 'stream', label: 'Fill records', search: 'Truck, driver, phone or pump' },
      { key: 'pumps', label: 'Pump ledger', search: 'Pump or highway' },
      { key: 'ecu', label: 'Bill vs engine' },
    ],
  },
  mileage: {
    param: 'view',
    options: [
      { key: 'vehicles', label: 'By truck', search: 'Truck number' },
      { key: 'completed', label: 'Full tank to full tank', search: 'Truck number' },
      // Hidden for now, see hubAccess above.
      // { key: 'cycles', label: 'Reconciled cycles', search: 'Truck number' },
      // { key: 'fleet', label: 'Fleet breakdown' },
      // { key: 'models', label: 'By model' },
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
  const oldChecks = requestedTab === 'reconciliation';
  const oldCheckView = searchParams.get('view');
  const migratedFillView = ['pumps', 'ecu'].includes(oldCheckView) ? oldCheckView : 'stream';
  const targetTab = oldChecks ? 'live' : oldCompleted || oldPerformance ? 'mileage' : requestedTab;
  const activeTab = access.tabs[targetTab] ? targetTab : defaultTab;

  // Keep old Bill checks links on the same filters inside Fills.
  // Date, manufacturer and search parameters survive the redirect.
  useEffect(() => {
    if (!ready || !oldChecks) return;
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'live');
    next.delete('view');
    if (migratedFillView === 'stream') next.delete('subtab');
    else next.set('subtab', migratedFillView);
    if (oldCheckView === 'flagged') {
      next.set('fillStatus', 'flagged');
      next.set('fillFuel', 'DIESEL');
    }
    setSearchParams(next, { replace: true });
  }, [ready, oldChecks, oldCheckView, migratedFillView, searchParams, setSearchParams]);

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
          { key: 'completed', label: 'Full tank to full tank', search: 'Truck number' },
        ]
      : subview.options;
  const allowedSubviews = tabOptions.filter(
    (o) => !access.views[activeTab] || access.views[activeTab].includes(o.key),
  );
  const requestedSubview = oldChecks
    ? migratedFillView
    : oldCompleted && activeTab === 'mileage'
      ? 'completed'
      : searchParams.get(subview.param);
  const active =
    allowedSubviews.find((o) => o.key === requestedSubview) || allowedSubviews[0] || null;
  const activeSubview = active?.key;
  const showFills = activeSubview === 'stream';
  const viewHasKpis = ['pumps', 'ecu', 'fleet', 'models'].includes(activeSubview);
  const [kpiTarget, setKpiTarget] = useState(null);
  const [toolbarTarget, setToolbarTarget] = useState(null);
  const canUseTelematics = ['OWNER', 'MANAGER'].includes(role);
  const telematics = canUseTelematics && searchParams.get('basis') !== 'cycles';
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
  const search = searchParams.get('search') || '';
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  useEffect(() => {
    if (!search) {
      setDebouncedSearch('');
      return undefined;
    }
    const id = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  // Clearing search (e.g. clicking a KPI card) takes effect immediately without a stale request.
  const effectiveSearch = search ? debouncedSearch : '';
  const deferredSearch = useDeferredValue(effectiveSearch);
  const [telematicsSort, setTelematicsSort] = useState({ sortBy: 'odometerKm', order: 'desc' });
  const [telematicsPage, setTelematicsPage] = useState(1);
  const telematicsScopeKey = JSON.stringify([
    dateRange.from,
    dateRange.to,
    range.manufacturer,
    effectiveSearch,
    telematicsSort,
  ]);
  const [prevTelematicsScope, setPrevTelematicsScope] = useState(telematicsScopeKey);
  if (prevTelematicsScope !== telematicsScopeKey) {
    setPrevTelematicsScope(telematicsScopeKey);
    setTelematicsPage(1);
  }
  const telematicsOpen = activeTab === 'mileage' && activeSubview === 'vehicles' && telematics;
  // Bumped after a bill is edited or deleted so the list and tiles refetch.
  const [refreshKey, setRefreshKey] = useState(0);
  // Backend-paged telematics read (with full-scope fleet summary + chart data).
  const telematicsFleet = useTelematicsMileage(range, {
    enabled: ready && telematicsOpen,
    branchId,
    refreshKey,
    query: {
      page: telematicsPage,
      limit: 15,
      sortBy: telematicsSort.sortBy,
      order: telematicsSort.order,
      search: effectiveSearch || undefined,
      chart: true,
    },
  });
  const [drawerDetail, setDrawerDetail] = useState(null);
  useEffect(() => setDrawerDetail(null), [manufacturers, detailMake]);
  // The truck whose fill-to-fill cycles the drawer is showing.
  const [cyclesTruck, setCyclesTruck] = useState(null);
  // The truck whose days the drawer is showing.
  const [daysTruck, setDaysTruck] = useState(null);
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
    setDaysTruck(null);
    updateParams({
      tab,
      subtab: null,
      view,
      fillStatus: null,
      fillFuel: null,
      truck: null,
      ...filters,
    });
  };

  const choosePreset = (key) => updateParams({ dates: key, from: null, to: null });
  const changeRange = (patch) => {
    const next = { ...range, ...patch };
    if (!next.from || !next.to || next.from > next.to) return;
    updateParams({ dates: null, from: next.from, to: next.to });
  };

  const searchHint = active?.search;
  const subviewsRef = useRef(null);
  useEffect(() => {
    const container = subviewsRef.current;
    const selected = container?.querySelector('[aria-pressed="true"]');
    if (!selected) return;
    const bounds = container.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < bounds.left) container.scrollLeft -= bounds.left - item.left;
    else if (item.right > bounds.right) container.scrollLeft += item.right - bounds.right;
  }, [activeTab, activeSubview, ready]);
  const tableControls = (
    <>
      {manufacturers && !showFills && (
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
      {activeTab === 'mileage' && activeSubview === 'vehicles' && canUseTelematics && (
        <SegmentedChips
          ariaLabel="Mileage basis"
          options={[
            { key: 'telematics', label: 'Sensor based' },
            { key: 'cycles', label: 'Cycle-based' },
          ]}
          value={telematics ? 'telematics' : 'cycles'}
          onChange={(basis) => {
            setCyclesTruck(null);
            updateParams({ basis: basis === 'cycles' ? basis : null });
          }}
        />
      )}
    </>
  );

  return (
    <>
      <PageShell
        className="ui-design mileage-hub-page"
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
            <div className="mhub-kpi-slot" ref={setKpiTarget} aria-label="View summary">
              {viewHasKpis ? null : telematicsOpen ? (
                <TelematicsSummaryCards
                  vehicles={telematicsFleet.data?.vehicles}
                  summary={telematicsFleet.data?.summary}
                  manufacturer={range.manufacturer}
                  loading={telematicsFleet.loading}
                />
              ) : (
                <MileageKpiBar
                  key={`kpis-${manufacturers || manufacturer}`}
                  range={summaryRange}
                  showFleetKmL={access.fleetMileage}
                  onOpenPerformance={() => openView('mileage', 'vehicles', { search: null })}
                  onOpenSpend={() => openView('live', null, { fillFuel: 'DIESEL', search: null })}
                  onOpenCoverage={() =>
                    openView('live', null, {
                      fillStatus: 'unverified',
                      fillFuel: 'DIESEL',
                      search: null,
                    })
                  }
                  onOpenCheck={() =>
                    openView('live', null, {
                      fillStatus: 'flagged',
                      fillFuel: 'DIESEL',
                      search: null,
                    })
                  }
                  refreshKey={refreshKey}
                />
              )}
            </div>

            <div className="mhub-navigation" aria-label="Mileage navigation">
              <div
                className="mhub-tabs"
                role="tablist"
                aria-label="Section"
                aria-orientation="horizontal"
                tabIndex={-1}
                onKeyDown={handleSectionKeyDown}
              >
                {TABS.filter((t) => access.tabs[t.key]).map(({ key, label, icon }) => {
                  const Icon = icon;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === key}
                      tabIndex={activeTab === key ? 0 : -1}
                      className="mhub-tab"
                      aria-controls="mhub-workspace"
                      id={`mhub-tab-${key}`}
                      onClick={() => openView(key, null, { search: null })}
                    >
                      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              <div
                className="mhub-subviews"
                ref={subviewsRef}
                role="group"
                aria-label={`${activeTab === 'live' ? 'Fills' : 'Mileage'} views`}
              >
                {allowedSubviews.map((option) => {
                  const Icon = VIEW_ICONS[option.key];
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={activeSubview === option.key}
                      onClick={() =>
                        openView(activeTab, activeTab === 'live' ? null : option.key, {
                          subtab: activeTab === 'live' ? option.key : null,
                          search: null,
                        })
                      }
                    >
                      <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <section
              id="mhub-workspace"
              className="mhub-workspace"
              role="tabpanel"
              aria-labelledby={`mhub-tab-${activeTab}`}
            >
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
              <div className="mhub-toolbar" ref={setToolbarTarget} aria-label="View controls">
                {tableControls}
              </div>
              <div className="mhub-view" key={`workspace-${manufacturers}-${detailMake}`}>
                {showFills && (
                  <LiveRefuelTab
                    key={activeSubview}
                    range={summaryRange}
                    searchQuery={deferredSearch}
                    fuelType={fillFuel}
                    onOpenDrawer={setDrawerDetail}
                    refreshKey={refreshKey}
                    showPriceEstimates={
                      ['OWNER', 'MANAGER'].includes(role) && isEnabled('fleetIntelligence')
                    }
                    priceBranchId={branchId}
                    embedded
                    toolbarTarget={toolbarTarget}
                    workspaceStatus={searchParams.get('fillStatus') || 'all'}
                    onWorkspaceStatusChange={(status) =>
                      updateParams({ fillStatus: status === 'all' ? null : status })
                    }
                    onWorkspaceFuelChange={(fuel) => updateParams({ fillFuel: fuel })}
                  />
                )}
                <Suspense
                  fallback={
                    <>
                      {viewHasKpis && (
                        <ViewKpiBar
                          target={kpiTarget}
                          items={[
                            'Loading summary',
                            'Loading distance',
                            'Loading fuel',
                            'Loading coverage',
                          ].map((label) => ({ label, value: '…', note: 'Loading this view' }))}
                        />
                      )}
                      <TabSkeleton />
                    </>
                  }
                >
                  {activeSubview === 'completed' && (
                    <CompletedCyclesSubtab
                      toolbarTarget={toolbarTarget}
                      range={range}
                      searchQuery={deferredSearch}
                      fuelCyclesAllowed={access.fuelCycles}
                    />
                  )}
                  {activeTab === 'live' && activeSubview === 'pumps' && (
                    <PumpLedgerView
                      toolbarTarget={toolbarTarget}
                      range={range}
                      searchQuery={deferredSearch}
                      kpiTarget={kpiTarget}
                    />
                  )}
                  {activeTab === 'mileage' &&
                    activeSubview === 'vehicles' &&
                    (telematics ? (
                      <TelematicsMileageView
                        toolbarTarget={toolbarTarget}
                        range={range}
                        fleet={telematicsFleet}
                        searchQuery={deferredSearch}
                        sort={telematicsSort}
                        onSort={setTelematicsSort}
                        page={telematicsPage}
                        onPageChange={setTelematicsPage}
                        onOpenTruck={setDaysTruck}
                      />
                    ) : (
                      <ByTruckMileageView
                        toolbarTarget={toolbarTarget}
                        range={range}
                        searchQuery={deferredSearch}
                        onOpenCycles={setCyclesTruck}
                      />
                    ))}
                  {activeTab === 'mileage' && activeSubview === 'fleet' && (
                    <FleetRollupView
                      range={range}
                      kpiTarget={kpiTarget}
                      toolbarTarget={toolbarTarget}
                    />
                  )}
                  {activeTab === 'mileage' && activeSubview === 'cycles' && (
                    <FillToFillView
                      toolbarTarget={toolbarTarget}
                      range={range}
                      searchQuery={deferredSearch}
                      onOpenCycles={setCyclesTruck}
                    />
                  )}
                  {activeTab === 'mileage' && activeSubview === 'expected' && (
                    <ExpectedFuelView
                      range={range}
                      plate={searchParams.get('truck') || ''}
                      toolbarTarget={toolbarTarget}
                    />
                  )}
                  {activeTab === 'live' && activeSubview === 'ecu' && (
                    <FuelComparisonPage
                      embedded
                      range={range}
                      kpiTarget={kpiTarget}
                      toolbarTarget={toolbarTarget}
                    />
                  )}
                  {activeTab === 'mileage' && activeSubview === 'models' && (
                    <ModelComparisonPage
                      embedded
                      range={range}
                      kpiTarget={kpiTarget}
                      toolbarTarget={toolbarTarget}
                    />
                  )}
                </Suspense>
              </div>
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

        <TruckDaysDrawer
          truck={daysTruck}
          range={range}
          onClose={() => setDaysTruck(null)}
          onOpenExpected={
            access.views.mileage.includes('expected')
              ? (plate) => openView('mileage', 'expected', { truck: plate, search: null })
              : null
          }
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
