import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageShell from '../../components/ui/PageShell';
import { useActiveBranch } from '../../contexts/BranchContext';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext';
import { getUserRole } from '../../utils/session.js';
import AddFuelRecord from './components/AddFuelRecord';
import HubSkeleton from './components/HubSkeleton';
import LiveRefuelTab from './components/LiveRefuelTab';
import MileageCyclesDrawer from './components/MileageCyclesDrawer';
import MileageNavigation from './components/MileageNavigation';
import MileageSummary from './components/MileageSummary';
import MileageToolbar from './components/MileageToolbar';
import MileageViews from './components/MileageViews';
import RefuelDetailDrawer from './components/RefuelDetailDrawer';
import TruckDaysDrawer from './components/TruckDaysDrawer';
import { onImported } from './chatUploadStore';
import { TELEMATICS_MAX_DAYS, hubRangeFromParams } from './mileageDates';
import { VIEWS_WITH_OWN_KPIS, hubAccess, hubView } from './mileageViews';
import useHubSearch from './useHubSearch';
import useMileageMakes from './useMileageMakes';
import useMileageRedirects from './useMileageRedirects';
import useTelematicsTable from './useTelematicsTable';
import './MileagePage.css';
import '../../components/ui/designScope.css';
import './MileageWorkspace.css';

export default function MileagePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { canAccess, isEnabled, ready } = useFeatureFlags();
  const { branchId } = useActiveBranch();
  const role = getUserRole();
  const access = hubAccess(canAccess, role);
  const { activeTab, views, view, searchHint, old } = hubView(searchParams, access);
  useMileageRedirects({ ready, activeTab, old });

  // One period, one make and one search for every view; all live in the URL.
  const fleet = useMileageMakes({ enabled: ready, branchId });
  const { preset, range: dates } = hubRangeFromParams(searchParams);
  const range = { ...dates, manufacturer: fleet.manufacturer };
  const search = searchParams.get('search') || '';
  const { settled, deferred } = useHubSearch(search);

  // Bumped after a bill is edited or deleted so the list and tiles refetch.
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = () => setRefreshKey((key) => key + 1);
  // A chat import that finishes while this page is open makes the list refresh.
  useEffect(() => onImported(() => setRefreshKey((key) => key + 1)), []);

  const telematicsOpen = view === 'vehicles' && access.manages;
  const telematics = useTelematicsTable({
    range,
    search: settled,
    open: ready && telematicsOpen,
    branchId,
    refreshKey,
  });

  // The views fill the cards and the toolbar of the page through these.
  const [kpiTarget, setKpiTarget] = useState(null);
  const [toolbarTarget, setToolbarTarget] = useState(null);
  // What is open beside the table: a fill, a truck's cycles, or a truck's days.
  const [fill, setFill] = useState(null);
  const [cyclesTruck, setCyclesTruck] = useState(null);
  const [daysTruck, setDaysTruck] = useState(null);
  useEffect(() => setFill(null), [fleet.manufacturer]);

  const updateParams = (patch, options = {}) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next, options);
  };

  const openView = (tab, viewKey = null, filters = {}) => {
    setFill(null);
    setCyclesTruck(null);
    setDaysTruck(null);
    updateParams({
      tab,
      subtab: null,
      view: viewKey,
      fillStatus: null,
      fillFuel: null,
      truck: null,
      ...filters,
    });
  };

  const period = {
    preset,
    range: dates,
    maxDays: telematicsOpen ? TELEMATICS_MAX_DAYS : undefined,
    onPreset: (key) => updateParams({ dates: key, from: null, to: null }),
    onRange: ({ from, to }) => updateParams({ dates: null, from, to }),
  };

  return (
    <PageShell
      className="ui-design mileage-hub-page"
      title="Diesel & Mileage"
      actions={
        ready && access.editBills ? (
          <AddFuelRecord
            vehicles={fleet.vehicles}
            vehiclesError={fleet.failed ? 'The truck list could not be loaded.' : null}
            onRetryVehicles={fleet.refetch}
          />
        ) : null
      }
    >
      {ready ? (
        <div className="mhub">
          <div className="mhub-kpi-slot" ref={setKpiTarget} aria-label="View summary">
            {VIEWS_WITH_OWN_KPIS.includes(view) ? null : (
              <MileageSummary
                telematics={telematicsOpen ? telematics.fleet : null}
                range={range}
                showFleetKmL={access.fleetMileage}
                refreshKey={refreshKey}
                onOpenView={openView}
              />
            )}
          </div>

          <MileageNavigation
            tabs={access.tabs}
            activeTab={activeTab}
            views={views}
            view={view}
            onOpenView={openView}
          />

          <section
            id="mhub-workspace"
            className="mhub-workspace"
            role="tabpanel"
            aria-labelledby={`mhub-tab-${activeTab}`}
          >
            <MileageToolbar
              toolbarRef={setToolbarTarget}
              period={period}
              fleet={fleet}
              onManufacturer={(value) => {
                setFill(null);
                fleet.setManufacturer(value);
              }}
              search={search}
              searchHint={searchHint}
              onSearch={(value) => updateParams({ search: value }, { replace: true })}
            />
            <div className="mhub-view" key={`workspace-${range.manufacturer}`}>
              {view === 'stream' ? (
                <LiveRefuelTab
                  range={range}
                  searchQuery={deferred}
                  fuelType={searchParams.get('fillFuel') === 'DIESEL' ? 'DIESEL' : null}
                  onOpenDrawer={setFill}
                  refreshKey={refreshKey}
                  showPriceEstimates={access.manages && isEnabled('fleetIntelligence')}
                  priceBranchId={branchId}
                  embedded
                  toolbarTarget={toolbarTarget}
                  workspaceStatus={searchParams.get('fillStatus') || 'all'}
                  onWorkspaceStatusChange={(status) =>
                    updateParams({ fillStatus: status === 'all' ? null : status })
                  }
                  onWorkspaceFuelChange={(fuel) => updateParams({ fillFuel: fuel })}
                />
              ) : (
                <MileageViews
                  view={view}
                  range={range}
                  search={deferred}
                  kpiTarget={kpiTarget}
                  toolbarTarget={toolbarTarget}
                  telematics={telematicsOpen ? telematics : null}
                  fuelCyclesAllowed={access.fuelCycles}
                  plate={searchParams.get('truck') || ''}
                  onOpenDays={setDaysTruck}
                  onOpenCycles={setCyclesTruck}
                />
              )}
            </div>
          </section>
        </div>
      ) : (
        <HubSkeleton />
      )}

      <RefuelDetailDrawer
        detail={fill}
        onClose={() => setFill(null)}
        canEdit={access.editBills}
        onChanged={() => {
          setFill(null);
          refresh();
        }}
      />
      <MileageCyclesDrawer truck={cyclesTruck} range={range} onClose={() => setCyclesTruck(null)} />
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
    </PageShell>
  );
}
