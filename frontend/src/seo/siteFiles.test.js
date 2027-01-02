import { describe, expect, it } from 'vitest';
import sitemapXml from './sitemapXml.js';
import llmsTxt from './llmsTxt.js';
import escapeHtml from './escapeHtml.js';
import CAPABILITIES from './capabilities.js';
import PUBLIC_PAGES from './publicPages.js';

describe('escapeHtml', () => {
  it('escapes the characters that can break out of text or an attribute', () => {
    expect(escapeHtml(`a & b <c> "d" 'e'`)).toBe('a &amp; b &lt;c&gt; &quot;d&quot; &#39;e&#39;');
  });
});

describe('sitemapXml', () => {
  const xml = sitemapXml(PUBLIC_PAGES);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

  it('lists every public page once, on the canonical host', () => {
    PUBLIC_PAGES.forEach((page) => {
      const url = `https://www.gnbedge.in${page.path}`;
      expect(locs.filter((loc) => loc === url)).toHaveLength(1);
    });
    expect(locs.every((loc) => loc.startsWith('https://www.gnbedge.in/'))).toBe(true);
  });

  it('includes the static privacy policy', () => {
    expect(locs).toContain('https://www.gnbedge.in/privacy-policy.html');
  });

  it('is a sitemap document with no dates it cannot stand behind', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).not.toContain('<lastmod>');
  });

  it('lists no sign-in or app address', () => {
    const APP_PATH = /\/(login|forgot-password|reset-password|track|onboarding|admin)(\/|$)/;
    expect(locs.some((loc) => APP_PATH.test(loc))).toBe(false);
  });
});

describe('llmsTxt', () => {
  const text = llmsTxt(PUBLIC_PAGES);

  it('opens with the site name and a one-paragraph summary', () => {
    const lines = text.split('\n');
    expect(lines[0]).toBe('# GNB Edge');
    expect(lines[2].startsWith('> GNB Edge is ')).toBe(true);
  });

  it('links every public page with its description', () => {
    PUBLIC_PAGES.forEach((page) => {
      expect(text).toContain(
        `- [${page.name}](https://www.gnbedge.in${page.path}): ${page.description}`,
      );
    });
  });

  it('lists every capability', () => {
    CAPABILITIES.forEach((line) => expect(text).toContain(`- ${line}`));
  });
});
