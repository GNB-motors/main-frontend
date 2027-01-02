const STYLESHEET_LINK = /<link\b[^>]*\brel="stylesheet"[^>]*>/g;
const HREF = /\bhref="([^"]+)"/;

/**
 * The stylesheets an HTML document links from this site (paths that start with
 * "/"), in order. Sheets on other hosts are left out: the build cannot read
 * them from its output folder.
 */
export default function stylesheetHrefs(html) {
  return (html.match(STYLESHEET_LINK) || [])
    .map((link) => HREF.exec(link)?.[1])
    .filter((href) => href?.startsWith('/') && !href.startsWith('//'));
}
