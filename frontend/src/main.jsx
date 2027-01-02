import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import AppRoot from './AppRoot.jsx';
import marketingPages from './components/routes/marketingPages.js';
import prerenderedPagePath from './seo/prerenderedPagePath.js';
import { initSentry, installGlobalHandlers } from './utils/sentry.js';
import './index.css';
import './styles/redesign/tokens.css';
import './styles/ui-tokens.css';

// Installed before render so an error thrown during the first mount — or in a
// promise nothing is awaiting — is still captured. Cheap and synchronous; the
// Sentry SDK itself still loads after paint.
installGlobalHandlers();

const container = document.getElementById('root');
const app = (
  <AppRoot Router={BrowserRouter}>
    <App />
  </AppRoot>
);
const mount = () => createRoot(container).render(app);

// A public page arrives with its HTML already rendered by the build
// (scripts/vitePrerender.mjs). Hydrate it instead of rendering again, and only
// once the page's chunk is in memory so hydration finishes in one pass. If the
// chunk cannot be loaded, a plain render lets the ErrorBoundary deal with it.
const prerendered = prerenderedPagePath(container, window.location.pathname);
if (prerendered) {
  marketingPages[prerendered].preload().then(() => hydrateRoot(container, app), mount);
} else {
  mount();
}

// Load the error-monitoring SDK after mount — it must not block first paint.
initSentry();
