// Vite plugin: after the normal client build, render every public page in
// src/seo/publicPages.js to static HTML and write the SEO files next to it.
//
// Why a plugin and not a separate npm script: CI, Vercel and the Docker image
// each call `vite build` in their own way. The hosting config (vercel.json,
// nginx.conf) sends requests to the files written here, so they must exist in
// every build that can be deployed. Tying them to `vite build` guarantees that.
//
// What it writes into the build output:
//   index.html                the prerendered home page
//   prerendered/<page>.html   the other public pages
//   app-shell.html            the empty app document, with noindex; every path
//                             that is not a public page is served this
//   sitemap.xml, llms.txt
//
// How: a second, Node-targeted Vite build of src/entry-prerender.jsx (the
// public pages only, so it stays small), which is then imported and called once
// per page. The client build's manifest tells each page which CSS and JS files
// it needs. Any failure fails the build; a half-prerendered site never ships.
//
// Every document written here also gets hints for the font stylesheets its CSS
// imports, read from the built CSS itself so they cannot drift from it.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import PUBLIC_PAGES from '../src/seo/publicPages.js';
import appShellDocument from '../src/seo/appShellDocument.js';
import fontHintTags from '../src/seo/fontHintTags.js';
import fontStylesheets from '../src/seo/fontStylesheets.js';
import llmsTxt from '../src/seo/llmsTxt.js';
import pageDocument from '../src/seo/pageDocument.js';
import prerenderedFile from '../src/seo/prerenderedFile.js';
import routeAssets from '../src/seo/routeAssets.js';
import sitemapXml from '../src/seo/sitemapXml.js';
import structuredData from '../src/seo/structuredData.js';
import stylesheetHrefs from '../src/seo/stylesheetHrefs.js';

const SERVER_ENTRY = 'src/entry-prerender.jsx';
const SERVER_BUNDLE = 'entry-prerender.mjs';
// Inside node_modules so Node resolves react and the router from the project,
// and so the bundle is never part of the deployed output or of git.
const SERVER_OUT_DIR = 'node_modules/.gnb-prerender';

async function loadRenderer(config, serverDir) {
  await build({
    root: config.root,
    mode: config.mode,
    logLevel: 'warn',
    build: {
      ssr: path.resolve(config.root, SERVER_ENTRY),
      outDir: serverDir,
      emptyOutDir: true,
      rollupOptions: { output: { entryFileNames: SERVER_BUNDLE } },
    },
  });
  // The query string defeats Node's module cache when a watch build runs twice.
  const bundleUrl = `${pathToFileURL(path.join(serverDir, SERVER_BUNDLE)).href}?built=${Date.now()}`;
  return (await import(bundleUrl)).default;
}

export default function vitePrerender() {
  let config;

  return {
    name: 'gnb:prerender-public-pages',
    apply: 'build',

    // The manifest maps each page module to its built CSS and JS. Only the
    // client build needs it; the nested server build must not emit one.
    config(_userConfig, { isSsrBuild }) {
      return isSsrBuild ? undefined : { build: { manifest: true } };
    },

    configResolved(resolved) {
      config = resolved;
    },

    async closeBundle(buildError) {
      // The nested server build loads this same config; it must not recurse.
      if (buildError || config.build.ssr) return;

      const outDir = path.resolve(config.root, config.build.outDir);
      const serverDir = path.resolve(config.root, SERVER_OUT_DIR);
      const manifestDir = path.join(outDir, '.vite');
      const template = await readFile(path.join(outDir, 'index.html'), 'utf8');
      const manifest = JSON.parse(await readFile(path.join(manifestDir, 'manifest.json'), 'utf8'));

      const entryCss = stylesheetHrefs(template);
      const fontTagsFor = async (cssHrefs) => {
        const texts = cssHrefs.map((href) => readFile(path.join(outDir, href), 'utf8'));
        return fontHintTags(fontStylesheets(await Promise.all(texts)));
      };

      const renderPage = await loadRenderer(config, serverDir);
      // Written from the untouched template, before the home page replaces it.
      await writeFile(
        path.join(outDir, 'app-shell.html'),
        appShellDocument(template, await fontTagsFor(entryCss)),
      );

      for (const page of PUBLIC_PAGES) {
        const assets = routeAssets(manifest, page.entry);
        const html = pageDocument(template, {
          page,
          appHtml: await renderPage(page.path),
          assets,
          fontTags: await fontTagsFor([...new Set([...entryCss, ...assets.css])]),
          jsonLd: structuredData(page),
        });
        const file = path.join(outDir, prerenderedFile(page));
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, html);
      }

      await writeFile(path.join(outDir, 'sitemap.xml'), sitemapXml(PUBLIC_PAGES));
      await writeFile(path.join(outDir, 'llms.txt'), llmsTxt(PUBLIC_PAGES));

      // Build-only files: the manifest lists every source path, and neither it
      // nor the server bundle is needed once the pages are written.
      await rm(manifestDir, { recursive: true, force: true });
      await rm(serverDir, { recursive: true, force: true });

      config.logger.info(`prerendered ${PUBLIC_PAGES.length} public pages`);
    },
  };
}
