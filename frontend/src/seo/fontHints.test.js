import { describe, expect, it } from 'vitest';
import fontHintTags from './fontHintTags.js';
import fontStylesheets from './fontStylesheets.js';
import stylesheetHrefs from './stylesheetHrefs.js';

const INTER = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap';
const ARCHIVO =
  'https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900&display=swap';
const TWO_FAMILIES =
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&family=Caveat:wght@400;600&display=swap';

const parse = (tags) =>
  new DOMParser().parseFromString(`<head>${tags.join('')}</head>`, 'text/html').head.children;

describe('fontStylesheets', () => {
  it('finds the import in every way a stylesheet can write it', () => {
    expect(fontStylesheets([`@import"${INTER}";body{margin:0}`])).toEqual([INTER]);
    expect(fontStylesheets([`@import url('${INTER}');`])).toEqual([INTER]);
    expect(fontStylesheets([`@import url("${INTER}");`])).toEqual([INTER]);
    expect(fontStylesheets([`@import url(${INTER});`])).toEqual([INTER]);
    expect(fontStylesheets([`@import '${INTER}';`])).toEqual([INTER]);
  });

  it('keeps the whole address, with its ";" and "&"', () => {
    expect(fontStylesheets([`@import"${ARCHIVO}";@import"${TWO_FAMILIES}";`])).toEqual([
      ARCHIVO,
      TWO_FAMILIES,
    ]);
  });

  it('lists each sheet once, in order, across several files', () => {
    const entry = `@import"${INTER}";@import"${ARCHIVO}";.a{color:red}`;
    const route = `@import"${TWO_FAMILIES}";@import"${INTER}";.b{color:blue}`;
    expect(fontStylesheets([entry, route])).toEqual([INTER, ARCHIVO, TWO_FAMILIES]);
  });

  it('ignores other imports and font addresses that are not imported', () => {
    const css = `@import"/assets/other.css";@import"https://example.com/x.css";
      .a{background:url(https://fonts.googleapis.com/icon.png)}`;
    expect(fontStylesheets([css])).toEqual([]);
    expect(fontStylesheets([])).toEqual([]);
  });
});

describe('fontHintTags', () => {
  it('writes nothing when the page imports no font sheet', () => {
    expect(fontHintTags([])).toEqual([]);
  });

  it('connects to both font hosts, the file host with CORS', () => {
    const [api, files] = parse(fontHintTags([INTER]));
    expect(api.rel).toBe('preconnect');
    expect(api.getAttribute('href')).toBe('https://fonts.googleapis.com');
    expect(api.hasAttribute('crossorigin')).toBe(false);
    expect(files.rel).toBe('preconnect');
    expect(files.getAttribute('href')).toBe('https://fonts.gstatic.com');
    expect(files.hasAttribute('crossorigin')).toBe(true);
  });

  it('preloads each sheet as a style, at exactly the imported address', () => {
    const preloads = [...parse(fontHintTags([INTER, TWO_FAMILIES]))].slice(2);
    expect(preloads.map((link) => link.getAttribute('href'))).toEqual([INTER, TWO_FAMILIES]);
    preloads.forEach((link) => {
      expect(link.rel).toBe('preload');
      expect(link.getAttribute('as')).toBe('style');
      expect(link.hasAttribute('crossorigin')).toBe(false);
    });
  });

  it('escapes the "&" between families', () => {
    expect(fontHintTags([TWO_FAMILIES])[2]).toContain('&amp;family=Caveat');
  });
});

describe('stylesheetHrefs', () => {
  it('lists the stylesheets served by this site, in order', () => {
    const html = `<head>
      <script type="module" crossorigin src="/assets/index-a.js"></script>
      <link rel="stylesheet" crossorigin href="/assets/index-a.css">
      <link href="/assets/Trips-b.css" rel="stylesheet">
      <link rel="modulepreload" crossorigin href="/assets/Trips-b.js">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">
      <link rel="stylesheet" href="//cdn.example.com/x.css">
    </head>`;
    expect(stylesheetHrefs(html)).toEqual(['/assets/index-a.css', '/assets/Trips-b.css']);
  });

  it('returns nothing for a document with no stylesheet', () => {
    expect(stylesheetHrefs('<head><title>x</title></head>')).toEqual([]);
  });
});
