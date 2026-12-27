import { useSearchParams } from 'react-router-dom';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext.jsx';
import { useActiveBranch } from '../../contexts/BranchContext.jsx';
import useApi from '../../hooks/useApi';
import { useFullPageLayout } from '../../hooks/usePageLayout';
import FleetDataService from '../../services/FleetDataService';
import { coverageNumbers } from '../FleetCoverage/coverageModel.js';
import { hasFleetAccess } from '../../utils/moduleAccess';
import { getUserRole } from '../../utils/session.js';
import { formatNum } from '../../utils/formatters';
import { groupSections, settingsAccess, visibleSections } from './settingsSections';
import { LocationsManager } from './settingsLocations';
import { FleetDataSettings } from './settingsFleetData';
import { IdleThresholdSetting } from './settingsIdling';
import { NetFuelSetting } from './settingsNetFuel';
import { OptimalSpeedBandsSetting } from './settingsOptimalSpeed';
import { EmailReportSettings } from './settingsEmailReports';
import { LanguageSetting } from './settingsLanguage';
import './Settings.css';

/**
 * Org setup in one place: locations, fleet data sources and coverage and the idle
 * threshold. ?section= picks the open one, so other pages can link straight to it.
 */
export default function SettingsPage() {
  useFullPageLayout();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isEnabled, canAccess } = useFeatureFlags();
  const { branches } = useActiveBranch();
  const role = (getUserRole() || '').toUpperCase();

  const access = settingsAccess({
    role,
    fleetAccess: hasFleetAccess(isEnabled),
    coverageFlag: canAccess('fleetIntelligence'),
    optimalSpeedFlag: canAccess('optimalSpeed'),
  });
  const sections = visibleSections(access);
  const active = sections.find((s) => s.key === searchParams.get('section')) || sections[0];

  // Fetched here, not in the section, so the nav can show the trucks without GPS too.
  const coverage = useApi((signal) => FleetDataService.getFleetCoverage(signal), [], {
    enabled: access.coverage,
  });
  const noGps = coverageNumbers(coverage.data).inFleetNoGps ?? 0;

  const badges = {
    locations: branches?.length ? { text: formatNum(branches.length) } : null,
    'fleet-data': noGps > 0 ? { text: `${formatNum(noGps)} without GPS`, tone: 'warn' } : null,
  };

  const open = (key) => setSearchParams({ section: key }, { replace: true });

  return (
    <div className="stx-page">
      <div className="stx-wrap">
        <h1 className="stx-title">Settings</h1>

        <div className="stx-layout">
          <nav className="stx-nav" aria-label="Settings sections">
            {groupSections(sections).map((g) => (
              <div key={g.label} className="stx-nav-group">
                <p className="stx-nav-heading">{g.label}</p>
                {g.items.map((s) => {
                  const Icon = s.icon;
                  const badge = badges[s.key];
                  return (
                    <button
                      key={s.key}
                      type="button"
                      className="stx-nav-item"
                      aria-current={s.key === active.key ? 'page' : undefined}
                      onClick={() => open(s.key)}
                    >
                      <span className="stx-nav-icon" aria-hidden="true">
                        <Icon size={22} strokeWidth={1.75} />
                      </span>
                      <span className="stx-nav-text">
                        <span className="stx-nav-label">{s.label}</span>
                        <span className="stx-nav-hint">{s.hint}</span>
                      </span>
                      {badge ? (
                        <span
                          className={`stx-nav-badge${badge.tone ? ` stx-nav-badge--${badge.tone}` : ''}`}
                        >
                          {badge.text}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <section className="stx-body" aria-labelledby={`stx-sec-${active.key}`}>
            {active.key === 'language' ? <LanguageSetting /> : null}
            {active.key === 'locations' ? (
              <LocationsManager canManage={access.manageLocations} />
            ) : null}
            {active.key === 'fleet-data' ? (
              <FleetDataSettings
                showAccounts={access.fleetEdgeAccounts}
                coverage={access.coverage ? coverage : null}
              />
            ) : null}
            {active.key === 'idling' ? (
              <>
                <IdleThresholdSetting canEdit={access.editIdling} />
                <NetFuelSetting canEdit={access.editIdling} />
              </>
            ) : null}
            {active.key === 'optimal-speed' ? (
              <OptimalSpeedBandsSetting canEdit={access.editOptimalSpeed} />
            ) : null}
            {active.key === 'email-reports' ? (
              <EmailReportSettings canEdit={access.editEmailReports} />
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
