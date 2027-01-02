import { describe, expect, it } from 'vitest';
import pageDocument from './pageDocument.js';
import appShellDocument from './appShellDocument.js';
import PUBLIC_PAGES from './publicPages.js';

const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>TMS — Fleet Management</title>
    <script type="module" crossorigin src="/assets/index-a.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-a.css">
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

const page = PUBLIC_PAGES.find(({ path }) => path === '/trips');
const assets = {
  css: ['/assets/index-a.css', '/assets/Trips-b.css'],
  js: ['/assets/index-a.js', '/assets/Trips-b.js'],
};
const build = (overrides = {}) =>
  pageDocument(TEMPLATE, {
    page,
    appHtml: '<h1>Trips</h1>',
    assets,
    jsonLd: { '@context': 'https://schema.org' },
    ...overrides,
  });
const parse = (html) => new DOMParser().parseFromString(html, 'text/html');

describe('pageDocument', () => {
  it('writes the page title, description and canonical into the head', () => {
    const doc = parse(build());
    expect(doc.title).toBe(page.title);
    expect(doc.querySelectorAll('title')).toHaveLength(1);
    expect(doc.querySelector('meta[name="description"]').content).toBe(page.description);
    expect(doc.querySelector('link[rel="canonical"]').getAttribute('href')).toBe(
      'https://www.gnbedge.in/trips',
    );
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('puts the rendered markup in #root and marks which page it is', () => {
    const root = parse(build()).getElementById('root');
    expect(root.dataset.prerendered).toBe('/trips');
    expect(root.innerHTML).toBe('<h1>Trips</h1>');
  });

  it('links the page’s own CSS and JS, but not what the template already loads', () => {
    const html = build();
    expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/Trips-b.css">');
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/Trips-b.js">');
    expect(html.match(/index-a\.css/g)).toHaveLength(1);
    expect(html.match(/index-a\.js/g)).toHaveLength(1);
  });

  it('keeps the entry script and stylesheet of the template', () => {
    const doc = parse(build());
    expect(doc.querySelector('script[type="module"]').getAttribute('src')).toBe(
      '/assets/index-a.js',
    );
    expect(doc.querySelector('meta[charset]')).not.toBeNull();
  });

  it('embeds structured data that cannot close its own script element', () => {
    const html = build({ jsonLd: { name: '</script><script>alert(1)</script>' } });
    const scripts = parse(html).querySelectorAll('script[type="application/ld+json"]');
    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0].textContent).name).toBe('</script><script>alert(1)</script>');
    expect(parse(html).querySelectorAll('script')).toHaveLength(2);
  });

  it('marks the tags it owns with the page path', () => {
    const doc = parse(build());
    const ownedBy = [...doc.head.querySelectorAll('[data-seo]')].map((el) =>
      el.getAttribute('data-seo'),
    );
    expect(ownedBy.length).toBeGreaterThan(10);
    expect(new Set(ownedBy)).toEqual(new Set(['/trips']));
  });

  it('keeps "$" in the markup literal', () => {
    const root = parse(build({ appHtml: '<p>$1 and $& stay</p>' })).getElementById('root');
    expect(root.textContent).toBe('$1 and $& stay');
  });

  it('escapes a title or description that contains markup characters', () => {
    const odd = { ...page, title: 'A & B "quoted" <b>', description: 'x " y' };
    const doc = parse(build({ page: odd }));
    expect(doc.title).toBe('A & B "quoted" <b>');
    expect(doc.querySelector('meta[name="description"]').content).toBe('x " y');
  });

  it('writes no structured data when none is given', () => {
    expect(build({ jsonLd: null })).not.toContain('application/ld+json');
  });

  it('adds the font hints ahead of the page’s own files', () => {
    const fontTags = ['<link rel="preconnect" href="https://fonts.googleapis.com">'];
    const html = build({ fontTags });
    expect(html.indexOf(fontTags[0])).toBeGreaterThan(html.indexOf('index-a.css'));
    expect(html.indexOf(fontTags[0])).toBeLessThan(html.indexOf('Trips-b.css'));
    expect(build()).not.toContain('preconnect');
  });

  it('refuses a template it no longer recognises', () => {
    const args = { page, appHtml: '', assets, jsonLd: null };
    expect(() => pageDocument(TEMPLATE.replace('<div id="root"></div>', ''), args)).toThrow();
    expect(() => pageDocument(TEMPLATE.replace(/<title>.*<\/title>/, ''), args)).toThrow();
  });
});

describe('appShellDocument', () => {
  it('adds noindex to the template and changes nothing else', () => {
    const html = appShellDocument(TEMPLATE);
    const doc = parse(html);
    expect(doc.querySelector('meta[name="robots"]').content).toBe('noindex');
    expect(doc.title).toBe('TMS — Fleet Management');
    expect(doc.getElementById('root').hasChildNodes()).toBe(false);
    expect(doc.getElementById('root').dataset.prerendered).toBeUndefined();
    expect(html.replace('  <meta name="robots" content="noindex" />\n  ', '')).toBe(TEMPLATE);
  });

  it('adds the font hints it is given after noindex', () => {
    const fontTags = ['<link rel="preconnect" href="https://fonts.googleapis.com">'];
    const head = parse(appShellDocument(TEMPLATE, fontTags)).head;
    expect(head.querySelector('meta[name="robots"]').content).toBe('noindex');
    expect(head.lastElementChild.rel).toBe('preconnect');
  });

  it('refuses a template with no head', () => {
    expect(() => appShellDocument('<html><body></body></html>')).toThrow();
  });
});
