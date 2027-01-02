import { Suspense } from 'react';
import { Routes } from 'react-router-dom';
import LottieLoader from './components/LottieLoader';
import RouterBridge from './components/routes/RouterBridge.jsx';
import ScrollToTop from './components/routes/ScrollToTop.jsx';
import RouteSeo from './components/routes/RouteSeo.jsx';

/**
 * Everything around the route table: the router helpers and the Suspense
 * boundary lazy pages load behind. `children` are <Route> elements.
 *
 * The browser (App.jsx, every route) and the build-time prerender
 * (entry-prerender.jsx, public pages only) both render through this, which is
 * what keeps the prerendered HTML identical to what the browser hydrates.
 */
export default function AppFrame({ children }) {
  return (
    <>
      <RouterBridge />
      <ScrollToTop />
      <RouteSeo />
      <Suspense fallback={<LottieLoader isLoading />}>
        <Routes>{children}</Routes>
      </Suspense>
    </>
  );
}
