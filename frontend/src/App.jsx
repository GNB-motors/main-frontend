import { Route } from 'react-router-dom';
import { lazy } from 'react';
import AppFrame from './AppFrame.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import publicRoutes from './components/routes/publicRoutes.jsx';
import superAdminRoutes from './components/routes/superAdminRoutes.jsx';
import dashboardRoutes from './components/routes/dashboardRoutes.jsx';

// Every route is lazy-loaded. Only the app shell, providers, ErrorBoundary,
// and the Suspense fallback ship in the main chunk. The dashboard layout is a
// route like any other — lazy so public (marketing) pages never pay for the
// authenticated shell: Sidebar/Navbar icons, base-ui dialogs, and axios all
// leave the entry chunk.
const DashboardLayout = lazy(() => import('./components/DashboardLayout'));

function App() {
  return (
    <AppFrame>
      {publicRoutes}

      {superAdminRoutes}

      {/* Protected Routes inside DashboardLayout */}
      <Route
        element={
          <RequireAuth>
            <DashboardLayout />
          </RequireAuth>
        }
      >
        {dashboardRoutes}
      </Route>
    </AppFrame>
  );
}

export default App;
