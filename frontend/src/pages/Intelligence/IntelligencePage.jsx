import './reportCardsReference.css';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import IntelligencePeriodPicker from './IntelligencePeriodPicker';
import IntelligenceFilters from './IntelligenceFilters';
import IntelligenceOverview from './IntelligenceOverview';
import IntelligenceSummaryTiles from './IntelligenceSummaryTiles';
import IntelligenceTabContent from './IntelligenceTabContent';
import IntelligenceViewSwitch from './IntelligenceViewSwitch';
import IntelligenceService from './IntelligenceService';
import {
  INSTANCE_TABS,
  INTELLIGENCE_SECTIONS,
  hiddenReason,
  movedTabDestination,
  resolveIntelligenceTab,
  sectionOfTab,
  tabById,
  viewLabel,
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

/** The tabs that always cover the whole fleet. */
const FLEET_ONLY_TABS = ['runs', 'places'];

/**
 * The tabs that are one driving task (idling, overspeed, cruise, detours).
 *
 * On those tabs the fleet-wide numbers give way to the two driving ones, in one
 * quiet line, so the task, its period and its evidence are the first thing on
 * the screen (screen review S14).
 */
const DRIVING_TASK_TABS = ['overspeed', 'cruise', 'detours', 'mileage'];
/** The performance tables; they cover the whole fleet and own their window. */
const PERFORMANCE_TABS = ['perfVehicles', 'perfDrivers', 'leaderboards'];

/**
 * Intelligence — what we worked out about the fleet, good and bad, with the
 * reason for every claim.
 *
 * The page answers "what needs me" first: three numbers, then the tabs in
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

  // Which views can have data for this fleet. An older API does not answer this:
  // then every view stays, as before.
  const { data: views } = useApi((signal) => IntelligenceService.getViews({ signal }), []);

  const actCount =
    !driver && !issuesLoading && !issuesError && issues && !issues.held
      ? issueCounts(selectIssueRows(issues.items, { vehicle, kind })).act
      : null;
  const active = resolveIntelligenceTab(requested);
  const section = sectionOfTab(active);
  const activeLabel = viewLabel(active, views);
  const emptyBecause = hiddenReason(active, views);
  const openTab = (tab) => updateParams({ tab, kind: null });
  const drivingTask = DRIVING_TASK_TABS.includes(active);
  const periodLabel = periodRangeLabel(from, to);

  // Idling and Fuel checks live under Fuel Management.
  const movedTo = movedTabDestination(searchParams);
  if (movedTo) return <Navigate to={movedTo} replace />;

  const viewSwitch = (
    <IntelligenceViewSwitch section={section} active={active} views={views} onOpen={openTab} />
  );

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
          summaryLoading={summaryLoading}
          issuesLoading={issuesLoading}
          from={from}
          to={to}
          vehicle={vehicle}
          driver={driver}
          kind={kind}
          onOpenTab={openTab}
          compact={drivingTask}
          breadcrumb={drivingTask ? ['Intelligence', section.label, activeLabel] : []}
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
                {entry.id === 'needs' && actCount ? (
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
              <h2>{activeLabel}</h2>
              {periodLabel && active !== 'coverage' ? (
                <span className="intel-panel-heading-period">{periodLabel}</span>
              ) : null}
            </div>
            <p>{emptyBecause ?? tabById(active)?.hint}</p>
          </div>
          {viewSwitch}
        </header>
      ) : null}
      <div role="tabpanel" aria-label={activeLabel} className="intel-panel">
        {emptyBecause ? null : (
          <IntelligenceTabContent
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
            headerControl={viewSwitch}
          />
        )}
      </div>
    </div>
  );
}
