import { beforeEach, describe, expect, it } from 'vitest';
import syncHead from './syncHead.js';
import headTags from './headTags.js';
import SITE from './site.js';
import PUBLIC_PAGES from './publicPages.js';

const page = (path) => PUBLIC_PAGES.find((each) => each.path === path);
const owned = (doc) => [...doc.head.querySelectorAll('[data-seo]')];
const canonical = (doc) => doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href');

// The head the build writes for a prerendered page: its tags plus structured data.
function prerenderedDocument(path) {
  const doc = document.implementation.createHTMLDocument(page(path).title);
  headTags(page(path)).forEach(({ tag, attrs }) => {
    const el = doc.createElement(tag);
    Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
    el.setAttribute('data-seo', path);
    doc.head.appendChild(el);
  });
  const jsonLd = doc.createElement('script');
  jsonLd.type = 'application/ld+json';
  jsonLd.setAttribute('data-seo', path);
  jsonLd.textContent = '{}';
  doc.head.appendChild(jsonLd);
  return doc;
}

describe('syncHead', () => {
  let doc;
  beforeEach(() => {
    doc = document.implementation.createHTMLDocument(SITE.defaultTitle);
  });

  it('writes the title and head tags of a public page', () => {
    syncHead(doc, '/trips');
    expect(doc.title).toBe(page('/trips').title);
    expect(canonical(doc)).toBe('https://www.gnbedge.in/trips');
    expect(doc.head.querySelector('meta[name="description"]').content).toBe(
      page('/trips').description,
    );
    expect(owned(doc)).toHaveLength(headTags(page('/trips')).length);
  });

  it('leaves a prerendered page alone while it is on its own path', () => {
    doc = prerenderedDocument('/about');
    const before = owned(doc);
    syncHead(doc, '/about');
    syncHead(doc, '/about/');
    expect(owned(doc)).toEqual(before);
    expect(doc.head.querySelector('script[type="application/ld+json"]')).not.toBeNull();
  });

  it('replaces the previous page’s tags on a move to another public page', () => {
    doc = prerenderedDocument('/about');
    syncHead(doc, '/trips');
    expect(doc.title).toBe(page('/trips').title);
    expect(doc.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(doc.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(canonical(doc)).toBe('https://www.gnbedge.in/trips');
    expect(owned(doc).every((el) => el.getAttribute('data-seo') === '/trips')).toBe(true);
  });

  it('drops structured data that described the page being left', () => {
    doc = prerenderedDocument('/');
    syncHead(doc, '/trips');
    expect(doc.head.querySelector('script[type="application/ld+json"]')).toBeNull();
  });

  it('clears every public tag and restores the app title on an app route', () => {
    doc = prerenderedDocument('/');
    syncHead(doc, '/login');
    expect(doc.title).toBe(SITE.defaultTitle);
    expect(owned(doc)).toHaveLength(0);
    expect(canonical(doc)).toBeUndefined();
  });

  it('does not touch head elements it does not own', () => {
    const viewport = doc.createElement('meta');
    viewport.setAttribute('name', 'viewport');
    doc.head.appendChild(viewport);
    syncHead(doc, '/trips');
    syncHead(doc, '/login');
    expect(doc.head.querySelector('meta[name="viewport"]')).toBe(viewport);
  });

  it('does not pile up tags when moving back and forth', () => {
    syncHead(doc, '/trips');
    syncHead(doc, '/about');
    syncHead(doc, '/trips');
    expect(owned(doc)).toHaveLength(headTags(page('/trips')).length);
  });
});
