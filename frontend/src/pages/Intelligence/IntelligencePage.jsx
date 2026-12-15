import './reportCardsReference.css';
import { lazy, Suspense } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import IntelligenceSkeleton from './IntelligenceSkeleton';
import { useApi } from '@/hooks/useApi';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import IntelligencePeriodPicker from './IntelligencePeriodPicker';
import IntelligenceFilters from './IntelligenceFilters';
import IntelligenceOverview from './IntelligenceOverview';
import IntelligenceSummaryTiles from './IntelligenceSummaryTiles';
import IntelligenceService from './IntelligenceService';
import {
  INSTANCE_TABS,
  INTELLIGENCE_SECTIONS,
  movedTabDestination,
  resolveIntelligenceTab,
  sectionOfTab,
  tabById,
} from './intelligenceTabs';
import {
  issueCounts,
  selectIssueRows,
  periodDates,
  periodRangeLabel,
  resolvePeriod,
} from './intelligenceModel';
import './IntelligencePage.css';
import './IntelligenceDesign.css';
import './recentIntelligenceDesign.css';
import '../../components/ui/designScope.css';
import '../Performance/performancePanels.css';
import AlertPageGuide from '../../components/alerts/AlertPageGuide';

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

/** The tabs that always cover the whole fleet. */
const FLEET_ONLY_TABS = ['runs', 'places'];

/**
 * The tabs that are one driving task (idling, overspeed, cruise, detours).
 *
 * On those tabs the five fleet-wide numbers collapse into one quiet line, so
 * the task, its period and its evidence are the first thing on the screen
 * (screen review S14).
 */
const DRIVING_TASK_TABS =
  INTELLIGENCE_SECTIONS.find((section) => section.id === 'driving')?.tabs ?? [];
/** The performance tables; they cover the whole fleet and own their window. */
const PERFORMANCE_TABS = ['perfVehicles', 'perfDrivers', 'leaderboards'];

function TabContent({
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

/**
 * Intelligence — what we worked out about the fleet, good and bad, with the
 * reason for every claim.
 *
 * The page answers "what needs me" first: five numbers, then the tabs in
 * sections. The tab, the period and the filters all live in the URL,
 * so a link to a page is a link to that exact view and the Back button goes
 * back through it.
 */
export default function IntelligencePage() {
  useFullPageLayout();
  const [searchParams, setSearchParams] = useSearchParams();

  const requested = searchParams.get('tab');
  const vehicle = searchParams.get('vehicle') ?? '';
  const driver = searchParams.get('driver') ?? '';
  const kind = searchParams.get('kind') ?? '';
  const period = resolvePeriod({ from: searchParams.get('from'), to: searchParams.get('to') });
  const { from, to } = period;
  const showFleetOverview =
    !requested ||
    ![
      'vehicles',
      'drivers',
      'drivingDna',
      'perfVehicles',
      'perfDrivers',
      'leaderboards',
      'coverage',
    ].includes(requested);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next);
  };

  const {
    data: summary,
    loading: summaryLoading,
    error: summaryError,
    refetch: summaryRefetch,
  } = useApi((signal) => IntelligenceService.getSummary({ from, to, signal }), [from, to], {
    enabled: showFleetOverview,
    scopeKey: showFleetOverview ? `${from}:${to}` : null,
  });

  const issuesRead = useApi(
    (signal) => IntelligenceService.getIssues({ from, to, signal }),
    [from, to],
    { enabled: showFleetOverview, scopeKey: showFleetOverview ? `${from}:${to}` : null },
  );
  const { data: issues, loading: issuesLoading, error: issuesError } = issuesRead;

  const actCount =
    !driver && !issuesLoading && !issuesError && issues && !issues.held
      ? issueCounts(selectIssueRows(issues.items, { vehicle, kind })).act
      : null;
  const active = resolveIntelligenceTab(requested, actCount);
  const section = sectionOfTab(active);
  const activeTab = tabById(active);
  const openTab = (tab) => updateParams({ tab, kind: null });
  const drivingTask = DRIVING_TASK_TABS.includes(active);
  const periodLabel = periodRangeLabel(from, to);

  // Idling and Fuel checks live under Fuel Management.
  const movedTo = movedTabDestination(searchParams);
  if (movedTo) return <Navigate to={movedTo} replace />;

  return (
    <div className="intelligence-page ui-design min-w-0 w-full">
      <header className="intel-header">
        <div className="min-w-0">
          <h1 className="intel-title">Intelligence</h1>
          <p className="intel-subtitle">
            What your trucks and drivers did, and what needs you
            {active !== 'coverage' ? (
              <span className="intel-subtitle-period">{periodRangeLabel(from, to)}</span>
            ) : null}
          </p>
          {summary?.tiles?.length && !summary?.held && !vehicle && !driver && !kind ? (
            <IntelligenceSummaryTiles tiles={summary.tiles} onOpenTab={openTab} />
          ) : null}
        </div>

        {active !== 'coverage' ? (
          <div className="intel-header-controls">
            <IntelligenceFilters
              showVehicle={
                !['coverage', 'drivers', ...FLEET_ONLY_TABS, ...PERFORMANCE_TABS].includes(active)
              }
              showDriver={active === 'drivers' || Object.hasOwn(INSTANCE_TABS, active)}
              vehicle={vehicle}
              driver={driver}
              onChange={(next) => updateParams({ vehicle: next.vehicle, driver: next.driver })}
            />
            <IntelligencePeriodPicker
              period={period}
              onPreset={(presetId) => {
                const dates = periodDates(presetId);
                updateParams({ from: dates.from, to: dates.to });
              }}
              onCustom={(range) => updateParams({ from: range.from, to: range.to })}
            />
          </div>
        ) : null}
      </header>
      <AlertPageGuide page="intelligence" />

      {showFleetOverview ? (
        <IntelligenceOverview
          summary={summary?.held ? null : summary}
          issues={issuesError ? null : issues}
          issuesLoading={issuesLoading}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
          kind={kind}
          onOpenTab={openTab}
          compact={drivingTask}
          breadcrumb={drivingTask ? ['Intelligence', section.label, activeTab?.label] : []}
        />
      ) : null}

      <nav className="intel-sections" aria-label="Intelligence sections">
        <div role="tablist" aria-label="Intelligence sections" className="intel-section-list">
          {INTELLIGENCE_SECTIONS.map((entry) => {
            const selected = entry.id === section.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className="intel-section-tab"
                onClick={() => {
                  if (!selected) openTab(entry.tabs[0]);
                }}
              >
                {entry.label}
                {entry.id === 'issues' && actCount ? (
                  <span className="intel-section-count" aria-label={`${actCount} need you`}>
                    {actCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {!['issues', 'vehicles', 'drivers'].includes(active) ? (
        <header className="intel-panel-heading intel-panel-heading--switch">
          <div className="intel-panel-heading-copy">
            <div className="intel-panel-heading-title">
              <h2>{activeTab?.label}</h2>
              {periodLabel && active !== 'coverage' ? (
                <span className="intel-panel-heading-period">{periodLabel}</span>
              ) : null}
            </div>
            <p>{activeTab?.hint}</p>
          </div>
          {section.tabs.length > 1 ? (
            <div
              className="intel-assessment-view-switch"
              role="tablist"
              aria-label={`${section.label} views`}
            >
              {section.tabs.map((id) => {
                const tab = tabById(id);
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={id === active}
                    onClick={() => openTab(id)}
                  >
                    <tab.icon size={16} aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </header>
      ) : null}
      <div role="tabpanel" aria-label={activeTab?.label} className="intel-panel">
        <TabContent
          active={active}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
          kind={kind}
          issuesRead={issuesRead}
          summary={{
            data: summary,
            loading: summaryLoading,
            error: summaryError,
            refetch: summaryRefetch,
          }}
          headerControl={
            ['vehicles', 'drivers'].includes(active) ? (
              <div
                className="intel-assessment-view-switch"
                role="tablist"
                aria-label="Trucks & drivers views"
              >
                {section.tabs.map((id) => {
                  const tab = tabById(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={id === active}
                      onClick={() => openTab(id)}
                    >
                      <tab.icon size={16} aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            ) : null
          }
        />
      </div>
    </div>
  );
}
