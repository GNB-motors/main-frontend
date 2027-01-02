import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router-dom';
import AppRoot from './AppRoot.jsx';
import AppFrame from './AppFrame.jsx';
import marketingPages from './components/routes/marketingPages.js';
import marketingRoutes from './components/routes/marketingRoutes.jsx';

/**
 * Build-time entry: renders one public page to the HTML that goes inside #root.
 * scripts/vitePrerender.mjs builds this file for Node and calls it once per
 * page in src/seo/publicPages.js. It never runs in the browser.
 *
 * The tree is the browser's (main.jsx) with StaticRouter in place of
 * BrowserRouter and only the public routes in the table. A render error rejects
 * instead of shipping a page that silently fell back to its loading state.
 */
export default async function renderPage(path) {
  const page = marketingPages[path];
  if (!page) throw new Error(`renderPage: "${path}" is not a public page`);
  await page.preload();

  let failure = null;
  const { prelude } = await prerender(
    <AppRoot Router={StaticRouter} routerProps={{ location: path }}>
      <AppFrame>{marketingRoutes}</AppFrame>
    </AppRoot>,
    {
      onError(error) {
        failure ??= error;
      },
    },
  );
  const html = await new Response(prelude).text();
  if (failure) throw failure;
  return html;
}
