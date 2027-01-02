// Matches `@import "…"`, `@import url(…)` and the minified `@import"…"`.
const FONT_IMPORT = /@import\s*(?:url\(\s*)?["']?(https:\/\/fonts\.googleapis\.com\/[^"')\s]+)/g;

/**
 * The Google Fonts stylesheets that the given CSS texts pull in with @import,
 * in the order they appear, without duplicates.
 *
 * An @import is only found once the stylesheet that holds it has downloaded,
 * and the page cannot paint until the imported sheet has arrived as well. The
 * build reads these addresses out of the built CSS so each page can ask for
 * them in its <head>, alongside the stylesheet instead of after it.
 */
export default function fontStylesheets(cssTexts) {
  const urls = new Set();
  for (const css of cssTexts) {
    for (const match of css.matchAll(FONT_IMPORT)) urls.add(match[1]);
  }
  return [...urls];
}
