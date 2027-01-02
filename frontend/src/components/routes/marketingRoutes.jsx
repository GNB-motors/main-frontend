import { Route } from 'react-router-dom';
import marketingPages from './marketingPages.js';

// Kept apart from the other public routes so the build-time prerender can
// render these pages without pulling the rest of the app into its bundle.
const marketingRoutes = Object.keys(marketingPages).map((path) => {
  const Page = marketingPages[path];
  return <Route key={path} path={path} element={<Page />} />;
});

export default marketingRoutes;
