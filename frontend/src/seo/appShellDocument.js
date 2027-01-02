const HEAD_END = '</head>';

/**
 * The HTML served for every path that is not a prerendered public page: the
 * signed-in app, sign-in and password pages, share links and unknown URLs.
 *
 * It is the built index.html plus noindex. Putting noindex in the served HTML,
 * not adding it from a script, matters: search engines honour a noindex they
 * see before rendering even if a script later removes it, and crawlers that
 * never run scripts see it too.
 */
export default function appShellDocument(template) {
  if (!template.includes(HEAD_END)) {
    throw new Error('appShellDocument: index.html no longer has </head>');
  }
  return template.replace(
    HEAD_END,
    () => `  <meta name="robots" content="noindex" />\n  ${HEAD_END}`,
  );
}
