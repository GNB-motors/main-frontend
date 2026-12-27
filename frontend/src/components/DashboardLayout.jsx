import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from '../errors/ErrorBoundary.jsx';
import Sidebar from './Sidebar.jsx';
import Navbar from './Navbar.jsx';
import LottieLoader from './LottieLoader.jsx';
import CommandPalette from './cluster/CommandPalette.jsx';
import ChatUploadIndicator from './ChatUploadIndicator.jsx';
import WhatsappExportDialog from '../pages/Mileage/WhatsappExportDialog.jsx';
import { ConfirmDialogHost } from './ui/ConfirmDialog.jsx';
import { usePageHeading } from '../hooks/usePageHeading.js';
import { storeMeProfile } from '../utils/profileStorage.js';
import { FeatureFlagsProvider, useFeatureFlags } from '../contexts/FeatureFlagsContext.jsx';
import { BranchProvider, useActiveBranch } from '../contexts/BranchContext.jsx';
import FleetLinkProvider from '../contexts/FleetLinkProvider.jsx';
import SupportPortalProvider from '../contexts/SupportPortalProvider.jsx';
import UsageAnalyticsProvider from '../contexts/UsageAnalyticsProvider.jsx';
import './DashboardLayout.css';

const DashboardLayoutInner = () => {
  // On a phone the open sidebar is a drawer over the page, so it starts
  // closed there; on a desktop it starts open as before.
  const [isSidebarOpen, setSidebarOpen] = React.useState(
    () => typeof window === 'undefined' || window.innerWidth > 992,
  );
  // Re-key the routed page on location switch so every fetch effect re-runs
  // against the newly selected branch (X-Branch-Id changes in the interceptor).
  const { branchId } = useActiveBranch();
  const { profile, ready } = useFeatureFlags();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // The top bar shows the heading the page itself renders, so a page is never
  // named twice in two different ways.
  const pageTitle = usePageHeading();

  // Dialogs, menus and popovers are drawn next to this layout, directly under <body>.
  // The class gives them the app's font too, and only while the app is on screen:
  // the marketing, login and onboarding pages keep their own (see .in-app in index.css).
  React.useLayoutEffect(() => {
    document.body.classList.add('in-app');
    return () => document.body.classList.remove('in-app');
  }, []);

  // Sync profile for the entire authenticated session, regardless of which page
  // the user lands on. Reads the /api/auth/me payload FeatureFlagsProvider already
  // fetched instead of firing a second request for the same endpoint.
  React.useEffect(() => {
    if (profile) storeMeProfile(profile);
  }, [profile]);

  // Hold the whole shell until the first /api/auth/me has settled: the sidebar
  // and the landing page both depend on its permissions/flags, and rendering
  // them first showed an empty/wrong sidebar and a page the user may not be
  // allowed to see. Only the first load gates — branch-switch refetches keep
  // the previous payload, so the shell never blanks after that.
  if (!ready) {
    return <LottieLoader isLoading size="medium" message="Loading your workspace..." />;
  }

  return (
    <div className="dashboard-layout">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <Sidebar isSidebarOpen={isSidebarOpen} setSidebarOpen={setSidebarOpen} />
      <main
        id="main-content"
        className={`main-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-collapsed'}`}
      >
        <Navbar toggleSidebar={() => setSidebarOpen(!isSidebarOpen)} pageTitle={pageTitle} />
        <div className="page-content" key={branchId || 'all-locations'}>
          <ConfirmDialogHost>
            {/* A page crash stays inside the page area; sidebar and navbar survive. */}
            <ErrorBoundary resetKey={pathname}>
              <Outlet />
            </ErrorBoundary>
          </ConfirmDialogHost>
        </div>
      </main>
      <CommandPalette />
      {/* The chat upload belongs to the session, not to the page: the pill is
          here, outside the page, so it is there on every page of the site. */}
      <ChatUploadIndicator />
      {/* One chat-upload dialog for the whole dashboard: it opens over any page. */}
      <WhatsappExportDialog onReview={() => navigate('/approvals?type=whatsapp')} />
    </div>
  );
};

const DashboardLayout = () => (
  <FeatureFlagsProvider>
    <BranchProvider>
      <FleetLinkProvider>
        <SupportPortalProvider>
          {/* Usage analytics remain independent of sidebar visibility. */}
          <UsageAnalyticsProvider>
            <DashboardLayoutInner />
          </UsageAnalyticsProvider>
        </SupportPortalProvider>
      </FleetLinkProvider>
    </BranchProvider>
  </FeatureFlagsProvider>
);

export default DashboardLayout;
