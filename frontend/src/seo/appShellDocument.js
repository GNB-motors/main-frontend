const HEAD_END = '</head>';

/**
 * The HTML served for every path that is not a prerendered public page: the
 * signed-in app, sign-in and password pages, share links and unknown URLs.
 *
 * It is the built index.html plus noindex. Putting noindex in the served HTML,
 * not adding it from a script, matters: search engines honour a noindex they
 * see before rendering even if a script later removes it, and crawlers that
 * never run scripts see it too.
 *
 * `fontTags` are the font hints for the entry stylesheet (see fontHintTags.js).
 */
export default function appShellDocument(template, fontTags = []) {
  if (!template.includes(HEAD_END)) {
    throw new Error('appShellDocument: index.html no longer has </head>');
  }
  const added = ['<meta name="robots" content="noindex" />', ...fontTags];
  return template.replace(HEAD_END, () => `  ${added.join('\n    ')}\n  ${HEAD_END}`);
}
