import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import PUBLIC_PAGES from './publicPages.js';
import SITE from './site.js';
import marketingPages from '../components/routes/marketingPages.js';

const fromRoot = (relative) => path.resolve(__dirname, '../..', relative);
const unique = (values) => new Set(values).size === values.length;

describe('publicPages', () => {
  it('lists exactly the pages the router prerenders', () => {
    expect(PUBLIC_PAGES.map((page) => page.path)).toEqual(Object.keys(marketingPages));
  });

  it('gives every page its own path, title and description', () => {
    expect(unique(PUBLIC_PAGES.map((page) => page.path))).toBe(true);
    expect(unique(PUBLIC_PAGES.map((page) => page.title))).toBe(true);
    expect(unique(PUBLIC_PAGES.map((page) => page.description))).toBe(true);
  });

  it.each(PUBLIC_PAGES)('$path stays within what a search result shows', (page) => {
    expect(page.title.length).toBeLessThanOrEqual(60);
    expect(page.title).toContain(SITE.name);
    expect(page.description.length).toBeGreaterThanOrEqual(70);
    expect(page.description.length).toBeLessThanOrEqual(160);
    expect(page.name).toBeTruthy();
  });

  it.each(PUBLIC_PAGES)('$path uses a clean lowercase path', (page) => {
    expect(page.path).toMatch(/^\/([a-z0-9]+(-[a-z0-9]+)*)?$/);
  });

  it.each(PUBLIC_PAGES)('$path points at a page module that exists', (page) => {
    expect(existsSync(fromRoot(page.entry))).toBe(true);
  });

  it('keeps the default title equal to the one in index.html', () => {
    const html = readFileSync(fromRoot('index.html'), 'utf8');
    expect(html).toContain(`<title>${SITE.defaultTitle}</title>`);
  });

  it('has the social image it advertises', () => {
    expect(existsSync(fromRoot(`public${SITE.socialImagePath}`))).toBe(true);
    expect(existsSync(fromRoot(`public${SITE.logoPath}`))).toBe(true);
  });
});
