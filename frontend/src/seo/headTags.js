import SITE from './site.js';
import canonicalUrl from './canonicalUrl.js';

/**
 * The head tags of one public page, as data: [{ tag, attrs }]. The build writes
 * them into the prerendered HTML and the browser applies the same list on a
 * client-side move between public pages, so the two can never disagree.
 * The <title> is handled separately by both callers.
 */
export default function headTags(page) {
  const url = canonicalUrl(page.path);
  const image = `${SITE.origin}${SITE.socialImagePath}`;
  const meta = (key, name, content) => ({ tag: 'meta', attrs: { [key]: name, content } });

  return [
    meta('name', 'description', page.description),
    { tag: 'link', attrs: { rel: 'canonical', href: url } },
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE.name),
    meta('property', 'og:locale', 'en_IN'),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', String(SITE.socialImageWidth)),
    meta('property', 'og:image:height', String(SITE.socialImageHeight)),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
    meta('name', 'twitter:image', image),
  ];
}
