import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import PUBLIC_PAGES from './publicPages.js';
import prerenderedFile from './prerenderedFile.js';
import SITE from './site.js';

const read = (relative) => readFileSync(path.resolve(__dirname, '../..', relative), 'utf8');
const vercel = JSON.parse(read('vercel.json'));
const nginx = read('nginx.conf');
const robots = read('public/robots.txt');

const APP_SHELL = '/app-shell.html';
const APP_PATHS = ['/login', '/digest', '/trips/123', '/track/abc', '/no-such-page', '/about/team'];

// Vercel serves a file that exists before it looks at rewrites, then uses the
// first rewrite whose source matches the whole path.
function rewriteTarget(urlPath) {
  for (const { source, destination } of vercel.rewrites) {
    const match = new RegExp(`^${source}$`).exec(urlPath);
    if (match) return destination.replace(/\$(\d)/g, (_, group) => match[Number(group)]);
  }
  return null;
}

describe('prerenderedFile', () => {
  it('writes the home page as index.html and the rest under prerendered/', () => {
    expect(prerenderedFile({ path: '/' })).toBe('index.html');
    expect(prerenderedFile({ path: '/fuel-and-mileage' })).toBe(
      'prerendered/fuel-and-mileage.html',
    );
  });
});

describe('vercel.json', () => {
  it.each(PUBLIC_PAGES.filter((page) => page.path !== '/'))(
    'serves $path from its prerendered file',
    (page) => {
      expect(rewriteTarget(page.path)).toBe(`/${prerenderedFile(page)}`);
    },
  );

  it.each(APP_PATHS)('serves %s from the noindex app shell', (urlPath) => {
    expect(rewriteTarget(urlPath)).toBe(APP_SHELL);
  });

  it('never rewrites to index.html, which is now the prerendered home page', () => {
    expect(vercel.rewrites.some(({ destination }) => destination.includes('index.html'))).toBe(
      false,
    );
  });

  it('still proxies the live API before any page rewrite', () => {
    expect(vercel.rewrites[0].source).toBe('/api/live/(.*)');
    expect(rewriteTarget('/api/live/abc')).toMatch(/^https:\/\//);
  });

  it('keeps the app host out of search results without touching the public host', () => {
    const robotsRules = vercel.headers.filter(({ headers }) =>
      headers.some(({ key }) => key === 'X-Robots-Tag'),
    );
    const siteWide = robotsRules.filter(({ source }) => source === '/(.*)');
    expect(siteWide).toHaveLength(1);
    expect(siteWide[0].has).toEqual([{ type: 'host', value: 'app.gnbedge.in' }]);
    expect(new URL(SITE.origin).host).not.toBe('app.gnbedge.in');
  });

  it('keeps share links out of search results', () => {
    const rule = vercel.headers.find(({ source }) => source === '/track/(.*)');
    expect(rule.headers).toEqual([{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]);
  });

  it('lets browsers cache fingerprinted assets for good', () => {
    const rule = vercel.headers.find(({ source }) => source === '/assets/(.*)');
    expect(rule.headers).toEqual([
      { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
    ]);
  });
});

describe('nginx.conf', () => {
  it('tries the prerendered page, then falls back to the app shell', () => {
    const sample = prerenderedFile({ path: '$uri' });
    expect(nginx).toContain(`try_files $uri $uri/ /${sample} ${APP_SHELL};`);
    expect(nginx).not.toMatch(/try_files[^;]*\/index\.html/);
  });
});

describe('robots.txt', () => {
  const lines = robots.split('\n').map((line) => line.trim());

  it('points crawlers at the sitemap on the canonical host', () => {
    expect(lines).toContain(`Sitemap: ${SITE.origin}/sitemap.xml`);
  });

  // A blocked path can never show its noindex tag, so app pages are left
  // fetchable and rely on the tag in the app shell.
  it('blocks nothing', () => {
    expect(lines.some((line) => /^disallow:\s*\S/i.test(line))).toBe(false);
  });
});
