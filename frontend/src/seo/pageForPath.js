import PUBLIC_PAGES from './publicPages.js';

const BY_PATH = new Map(PUBLIC_PAGES.map((page) => [page.path, page]));

/**
 * The public page served at `pathname`, or null when the path belongs to the
 * app. A trailing slash is the same page to the router, so it is here too.
 */
export default function pageForPath(pathname) {
  const path = String(pathname || '/');
  const trimmed = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return BY_PATH.get(trimmed || '/') ?? null;
}
