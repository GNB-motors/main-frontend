import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { prerender } from 'react-dom/static';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import renderPage from './entry-prerender.jsx';
import App from './App.jsx';
import AppRoot from './AppRoot.jsx';
import PUBLIC_PAGES from './seo/publicPages.js';
import marketingPages from './components/routes/marketingPages.js';

// jsdom has neither; the marketing pages ask for both once they are mounted.
function stubBrowserApis() {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
  vi.stubGlobal(
    'IntersectionObserver',
    class IntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

// Build and browser never share a process; this test makes them. React's server
// renderer leaves the last page's context values in place when it finishes and
// warns when a second renderer then uses the same contexts. Rendering an empty
// element makes it put the values back, and the warning is expected here.
const releaseServerRenderer = () => prerender(<i />);
// Each case loads a whole marketing page; a cold shared CI runner needs room.
const SLOW = 60000;
const TWO_RENDERERS = 'Detected multiple renderers concurrently rendering the same context';

describe('renderPage', () => {
  it.each(PUBLIC_PAGES)(
    'renders $path to real content with one heading',
    async ({ path }) => {
      const html = await renderPage(path);
      const root = document.createElement('div');
      root.innerHTML = html;
      expect(root.querySelectorAll('h1')).toHaveLength(1);
      expect(root.textContent.length).toBeGreaterThan(800);
      // Every public page links to the others through the nav and footer.
      expect(root.querySelector('a[href="/contact-us"]')).not.toBeNull();
    },
    SLOW,
  );

  it('rejects a path that is not a public page', async () => {
    await expect(renderPage('/login')).rejects.toThrow(/not a public page/);
  });
});

// The browser hydrates the build's HTML with the full route table (App), while
// the build renders it with the public routes only. The two must produce the
// same markup or React discards the prerendered page and renders it again.
describe('hydrating a prerendered page with the full app', () => {
  let container;
  let root;
  let consoleError;

  beforeEach(() => {
    stubBrowserApis();
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    container.remove();
    consoleError.mockRestore();
    vi.unstubAllGlobals();
  });

  it.each(PUBLIC_PAGES)(
    '$path hydrates without a mismatch',
    async ({ path }) => {
      container.innerHTML = await renderPage(path);
      await releaseServerRenderer();
      const heading = container.querySelector('h1');
      const recoverable = [];

      await marketingPages[path].preload();
      await act(async () => {
        root = hydrateRoot(
          container,
          <AppRoot Router={MemoryRouter} routerProps={{ initialEntries: [path] }}>
            <App />
          </AppRoot>,
          { onRecoverableError: (error) => recoverable.push(error.message) },
        );
      });

      expect(recoverable).toEqual([]);
      const errors = consoleError.mock.calls
        .map((call) => call.map(String).join(' ').slice(0, 300))
        .filter((message) => !message.startsWith(TWO_RENDERERS));
      expect(errors).toEqual([]);
      expect(container.querySelector('h1')).toBe(heading);
    },
    SLOW,
  );
});
