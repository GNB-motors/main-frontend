import escapeHtml from './escapeHtml.js';
import headTags from './headTags.js';

const TITLE = /<title>[^<]*<\/title>/;
const EMPTY_ROOT = '<div id="root"></div>';
const HEAD_END = '</head>';

const attributes = (attrs) =>
  Object.entries(attrs)
    .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
    .join(' ');

// "<" is escaped so no text inside the data can close the script element.
const jsonLdScript = (data, path) =>
  `<script type="application/ld+json" data-seo="${escapeHtml(path)}">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/**
 * The complete HTML of one prerendered public page.
 *
 * `template` is the index.html Vite built (it carries the entry script and
 * stylesheet). The result keeps everything in it and adds: the page's title and
 * head tags, its structured data, <link>s for the page's own CSS and JS so the
 * first paint is styled, the font hints in `fontTags` (see fontHintTags.js),
 * and the rendered markup inside #root.
 *
 * `data-prerendered` tells the client which path the markup belongs to; it
 * hydrates only when that matches the address it was served at.
 */
export default function pageDocument(template, options) {
  const { page, appHtml, assets, jsonLd, fontTags = [] } = options;
  if (!TITLE.test(template) || !template.includes(EMPTY_ROOT) || !template.includes(HEAD_END)) {
    throw new Error('pageDocument: index.html no longer has the <title>, </head> or empty #root');
  }

  const seoTags = headTags(page)
    .map(({ tag, attrs }) => `<${tag} ${attributes(attrs)} data-seo="${escapeHtml(page.path)}" />`)
    .concat(jsonLd ? [jsonLdScript(jsonLd, page.path)] : []);
  // A page chunk imports the entry chunk, whose script and stylesheet the
  // template already loads; linking those again would fetch nothing new.
  const isNew = (href) => !template.includes(`"${href}"`);
  const assetLinks = [
    ...assets.css
      .filter(isNew)
      .map((href) => `<link rel="stylesheet" crossorigin href="${escapeHtml(href)}">`),
    ...assets.js
      .filter(isNew)
      .map((href) => `<link rel="modulepreload" crossorigin href="${escapeHtml(href)}">`),
  ];

  // Function replacements: a "$" in a title or in the markup must stay literal.
  return template
    .replace(TITLE, () => [`<title>${escapeHtml(page.title)}</title>`, ...seoTags].join('\n    '))
    .replace(HEAD_END, () => `  ${[...fontTags, ...assetLinks].join('\n    ')}\n  ${HEAD_END}`)
    .replace(
      EMPTY_ROOT,
      () => `<div id="root" data-prerendered="${escapeHtml(page.path)}">${appHtml}</div>`,
    );
}
