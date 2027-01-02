import ErrorBoundary from './errors/ErrorBoundary.jsx';
import LanguageProvider from './contexts/LanguageProvider.jsx';
import DeferredToastHost from './components/DeferredToastHost.jsx';

/**
 * The providers every render of the app sits inside. `Router` is BrowserRouter
 * in the browser and StaticRouter in the build-time prerender; sharing the rest
 * keeps the two trees the same shape, which hydration depends on.
 */
export default function AppRoot(props) {
  const { Router, routerProps, children } = props;
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <Router {...routerProps}>
          {children}
          <DeferredToastHost />
        </Router>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
