import React, { useState, useEffect } from 'react';
import { ListFilter, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import ReportsSidebar from '../../components/ReportsSidebar';
import '../PageStyles.css';
import './ReportsPage.css';
import { useFeatureFlags } from '../../contexts/FeatureFlagsContext';
import { DEFAULT_REPORT, canonicalReportId, resolveReport } from './reportCatalog';

import VehicleReport from './reports/VehicleReport.jsx';
import MileageIntervalReport from './reports/MileageIntervalReport.jsx';
import DieselRefuelReport from './reports/DieselRefuelReport.jsx';
import AdBlueComparisonReport from './reports/AdBlueComparisonReport.jsx';
import ModelComparisonPage from '../MileageTracking/ModelComparisonPage.jsx';
import TripReport from './reports/TripReport.jsx';
import RunningCostReport from './reports/RunningCostReport.jsx';
import LaneKmReport from './reports/LaneKmReport.jsx';
import BdReport from './reports/BdReport.jsx';
import CustomReportsPage from './reports/custom/CustomReportsPage.jsx';

const REPORT_COMPONENTS = {
  vehicle: () => <VehicleReport />,
  mileageIntervals: () => <MileageIntervalReport />,
  modelComparison: () => <ModelComparisonPage />,
  dieselReport: () => <DieselRefuelReport />,
  adblueReport: () => <AdBlueComparisonReport />,
  trips: () => <TripReport />,
  runningCost: () => <RunningCostReport />,
  laneKm: () => <LaneKmReport />,
  bdReport: () => <BdReport />,
  customReports: () => <CustomReportsPage />,
};

const ReportsPage = () => {
  const [reportNavOpen, setReportNavOpen] = useState(false);
  const [scopeNotice, setScopeNotice] = useState('');
  const [isMainSidebarCollapsed, setIsMainSidebarCollapsed] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const { isEnabled, loading: flagsLoading } = useFeatureFlags();

  // The selected report lives in the URL (?report=vehicle) so a refresh or a
  // shared link opens the same report. Until flags load, trust the URL; after,
  // fall back to the default if this org cannot open the requested report.
  // Switching reports keeps the shared filter params (?dates, ?vehicle, …) so
  // the same slice of the business can be compared across two reports.
  const requested = searchParams.get('report') || DEFAULT_REPORT;
  // A report folded into another one (see REPORT_ALIASES) opens its successor.
  const activeReport = flagsLoading
    ? canonicalReportId(requested)
    : resolveReport(requested, isEnabled);
  const unsupportedManufacturer = activeReport === 'laneKm';
  useEffect(() => {
    if (!unsupportedManufacturer || !searchParams.has('manufacturer')) return;
    setScopeNotice(
      'Manufacturer filter cleared: this report uses reference or snapshot data that cannot be filtered by manufacturer.',
    );
    const next = new URLSearchParams(searchParams);
    next.delete('manufacturer');
    setSearchParams(next, { replace: true });
  }, [unsupportedManufacturer, searchParams, setSearchParams]);
  const setSelectedReport = (id) => {
    setReportNavOpen(false);
    if (id !== 'laneKm') setScopeNotice('');
    const next = new URLSearchParams(searchParams);
    next.set('report', id);
    setSearchParams(next, { replace: true });
  };

  // Remove global page-content padding only for this page
  useEffect(() => {
    const pageContentEl = document.querySelector('.page-content');
    if (pageContentEl) {
      pageContentEl.classList.add('no-padding');
    }
    return () => {
      if (pageContentEl) {
        pageContentEl.classList.remove('no-padding');
      }
    };
  }, []);

  // Effect to track main sidebar collapse state
  useEffect(() => {
    const checkMainSidebarState = () => {
      const sidebar = document.querySelector('.sidebar');
      const isCollapsed = sidebar && !sidebar.classList.contains('open');
      setIsMainSidebarCollapsed(isCollapsed);
    };
    checkMainSidebarState();
    const observer = new MutationObserver(checkMainSidebarState);
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
      observer.observe(sidebar, { attributes: true, attributeFilter: ['class'] });
    }
    return () => observer.disconnect();
  }, []);

  const renderReport = REPORT_COMPONENTS[activeReport] || REPORT_COMPONENTS[DEFAULT_REPORT];

  return (
    <div className="reports-page-container">
      <ReportsSidebar
        isOpen
        mobileOpen={reportNavOpen}
        selectedReport={activeReport}
        setSelectedReport={setSelectedReport}
      />
      <div
        className={`reports-content with-sidebar ${isMainSidebarCollapsed ? 'main-sidebar-collapsed' : ''}`}
      >
        <div className="reports-mobile-nav">
          <button
            type="button"
            aria-expanded={reportNavOpen}
            aria-controls="report-side-nav"
            onClick={() => setReportNavOpen((open) => !open)}
          >
            {reportNavOpen ? (
              <X size={16} aria-hidden="true" />
            ) : (
              <ListFilter size={16} aria-hidden="true" />
            )}
            {reportNavOpen ? 'Close reports' : 'Browse reports'}
          </button>
        </div>
        <div className="reports-main-content">
          {scopeNotice ? (
            <p role="status" className="p-3 text-sm">
              {scopeNotice}
            </p>
          ) : null}
          {renderReport()}
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
