/**
 * Where the build writes a public page, relative to the build output.
 *
 * The home page is index.html, which every host serves for "/". The others sit
 * under prerendered/ and the hosting rewrites (vercel.json, nginx.conf) map a
 * page path to its file; hostingConfig.test.js holds the two together.
 */
export default function prerenderedFile(page) {
  return page.path === '/' ? 'index.html' : `prerendered${page.path}.html`;
}
