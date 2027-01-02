import pageForPath from './pageForPath.js';

/**
 * The public page path whose prerendered HTML is in `container`, or null.
 *
 * The build marks the markup it renders with data-prerendered="<path>". It is
 * only safe to hydrate when that is the page the router will render for the
 * current address; in every other case (the app shell, or the markup of one
 * page served at another address) the caller must do a plain client render.
 */
export default function prerenderedPagePath(container, pathname) {
  const built = container?.dataset?.prerendered;
  if (!built || !container.hasChildNodes()) return null;
  return pageForPath(pathname)?.path === built ? built : null;
}
