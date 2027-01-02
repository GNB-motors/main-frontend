import { describe, expect, it } from 'vitest';
import prerenderedPagePath from './prerenderedPagePath.js';

function container(prerendered, html = '<main>page</main>') {
  const el = document.createElement('div');
  if (prerendered !== undefined) el.dataset.prerendered = prerendered;
  el.innerHTML = html;
  return el;
}

describe('prerenderedPagePath', () => {
  it('returns the page when its markup is served at its own address', () => {
    expect(prerenderedPagePath(container('/trips'), '/trips')).toBe('/trips');
    expect(prerenderedPagePath(container('/'), '/')).toBe('/');
  });

  it('accepts a trailing slash on the address', () => {
    expect(prerenderedPagePath(container('/trips'), '/trips/')).toBe('/trips');
  });

  it('returns null for the app shell', () => {
    expect(prerenderedPagePath(container(undefined, ''), '/login')).toBeNull();
    expect(prerenderedPagePath(container(undefined, ''), '/')).toBeNull();
  });

  it('returns null when one page’s markup is served at another address', () => {
    expect(prerenderedPagePath(container('/'), '/trips')).toBeNull();
    expect(prerenderedPagePath(container('/'), '/login')).toBeNull();
  });

  it('returns null when the marker is there but the markup is not', () => {
    expect(prerenderedPagePath(container('/trips', ''), '/trips')).toBeNull();
  });

  it('returns null without a container', () => {
    expect(prerenderedPagePath(null, '/')).toBeNull();
  });
});
