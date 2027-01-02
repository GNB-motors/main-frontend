import SITE from './site.js';

/** Absolute URL on the canonical host for a site path ('/' or '/about'). */
export default function canonicalUrl(path) {
  return `${SITE.origin}${path === '/' ? '/' : path}`;
}
