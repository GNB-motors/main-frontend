import escapeHtml from './escapeHtml.js';

/**
 * <head> tags that start the font downloads early: a connection to the two font
 * hosts, and a preload for each font stylesheet the page's CSS imports.
 *
 * The preloads carry no `crossorigin`, like the @import requests they stand in
 * for; with it the browser would not reuse them and would fetch each sheet
 * twice. The font files themselves are fetched with CORS, hence `crossorigin`
 * on the second connection. Changes when the fonts arrive, not what is shown.
 */
export default function fontHintTags(stylesheetUrls) {
  if (stylesheetUrls.length === 0) return [];
  return [
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    ...stylesheetUrls.map((url) => `<link rel="preload" as="style" href="${escapeHtml(url)}">`),
  ];
}
