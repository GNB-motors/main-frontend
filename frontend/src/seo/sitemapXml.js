import canonicalUrl from './canonicalUrl.js';
import escapeHtml from './escapeHtml.js';

/**
 * Static pages that are indexable but are not React routes, so they are not in
 * the public page list.
 */
const EXTRA_PATHS = ['/privacy-policy.html'];

/**
 * sitemap.xml for the canonical host. No <lastmod>: the build cannot know when
 * a page's content last changed, and a date that moves on every deploy teaches
 * crawlers to ignore it.
 */
export default function sitemapXml(pages) {
  const urls = [...pages.map((page) => page.path), ...EXTRA_PATHS]
    .map((path) => `  <url><loc>${escapeHtml(canonicalUrl(path))}</loc></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
