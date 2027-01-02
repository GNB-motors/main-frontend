import { describe, expect, it } from 'vitest';
import headTags from './headTags.js';
import canonicalUrl from './canonicalUrl.js';
import PUBLIC_PAGES from './publicPages.js';

const find = (tags, key, name) => tags.find(({ attrs }) => attrs[key] === name)?.attrs;

describe('canonicalUrl', () => {
  it('always points at the canonical host', () => {
    expect(canonicalUrl('/')).toBe('https://www.gnbedge.in/');
    expect(canonicalUrl('/about')).toBe('https://www.gnbedge.in/about');
  });
});

describe('headTags', () => {
  const page = PUBLIC_PAGES.find(({ path }) => path === '/fuel-and-mileage');
  const tags = headTags(page);

  it('describes the page and names its canonical address', () => {
    expect(find(tags, 'name', 'description').content).toBe(page.description);
    expect(find(tags, 'rel', 'canonical').href).toBe('https://www.gnbedge.in/fuel-and-mileage');
  });

  it('gives link previews the same title, description and address', () => {
    expect(find(tags, 'property', 'og:title').content).toBe(page.title);
    expect(find(tags, 'property', 'og:description').content).toBe(page.description);
    expect(find(tags, 'property', 'og:url').content).toBe(
      'https://www.gnbedge.in/fuel-and-mileage',
    );
    expect(find(tags, 'name', 'twitter:card').content).toBe('summary_large_image');
  });

  it('uses an absolute image address with its size', () => {
    expect(find(tags, 'property', 'og:image').content).toBe('https://www.gnbedge.in/og-image.jpg');
    expect(find(tags, 'property', 'og:image:width').content).toBe('1200');
    expect(find(tags, 'property', 'og:image:height').content).toBe('630');
    expect(find(tags, 'name', 'twitter:image').content).toBe('https://www.gnbedge.in/og-image.jpg');
  });

  it('never asks search engines to skip a public page', () => {
    PUBLIC_PAGES.forEach((each) => {
      expect(find(headTags(each), 'name', 'robots')).toBeUndefined();
    });
  });
});
