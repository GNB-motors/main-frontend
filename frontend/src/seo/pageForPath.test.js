import { describe, expect, it } from 'vitest';
import pageForPath from './pageForPath.js';

describe('pageForPath', () => {
  it('finds a public page by its path', () => {
    expect(pageForPath('/').path).toBe('/');
    expect(pageForPath('/trips').path).toBe('/trips');
  });

  it('treats a trailing slash as the same page', () => {
    expect(pageForPath('/trips/').path).toBe('/trips');
    expect(pageForPath('/about//').path).toBe('/about');
  });

  it('returns null for app, sign-in and unknown paths', () => {
    expect(pageForPath('/login')).toBeNull();
    expect(pageForPath('/trips/123')).toBeNull();
    expect(pageForPath('/Trips')).toBeNull();
    expect(pageForPath('/no-such-page')).toBeNull();
  });

  it('falls back to the home page for an empty path', () => {
    expect(pageForPath('').path).toBe('/');
    expect(pageForPath(undefined).path).toBe('/');
  });
});
