import SITE from './site.js';
import headTags from './headTags.js';
import pageForPath from './pageForPath.js';

/** Marks a head element this module owns; the value is the page path it describes. */
const OWNED = 'data-seo';

/**
 * Makes the document head describe the page at `pathname`.
 *
 * Crawlers read the prerendered HTML, where the build has already written these
 * tags. This keeps a browser tab, and a link copied from it, right after a
 * client-side route change. A prerendered page that is still on its own path is
 * left untouched, so its structured data survives for crawlers that run scripts.
 * Structured data is only ever written by the build: leaving a page removes it
 * and nothing is added for the next one.
 */
export default function syncHead(doc, pathname) {
  const page = pageForPath(pathname);
  doc.title = page ? page.title : SITE.defaultTitle;

  const owned = [...doc.head.querySelectorAll(`[${OWNED}]`)];
  if (page && owned.length > 0 && owned.every((el) => el.getAttribute(OWNED) === page.path)) {
    return;
  }

  owned.forEach((el) => el.remove());
  if (!page) return;

  headTags(page).forEach(({ tag, attrs }) => {
    const el = doc.createElement(tag);
    Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
    el.setAttribute(OWNED, page.path);
    doc.head.appendChild(el);
  });
}
