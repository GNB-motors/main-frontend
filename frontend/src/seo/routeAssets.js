/**
 * The built files one page needs before it can paint: its own chunk and every
 * chunk it imports statically, with their stylesheets.
 *
 * A prerendered page shows its HTML before any script runs. Without these
 * <link>s the page's CSS would only arrive when the lazy route chunk loads, and
 * the first paint would be unstyled. Dynamic imports are left out on purpose:
 * they are fetched when used, not up front.
 *
 * `manifest` is Vite's build manifest; `entry` is a key in it (the page module,
 * relative to the project root). Returns paths relative to the site root, in
 * dependency order, without duplicates.
 */
export default function routeAssets(manifest, entry) {
  if (!manifest[entry]) {
    throw new Error(`routeAssets: "${entry}" is not in the build manifest`);
  }
  const css = new Set();
  const js = new Set();
  const seen = new Set();

  const visit = (key) => {
    if (seen.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    if (!chunk) return;
    (chunk.imports || []).forEach(visit);
    (chunk.css || []).forEach((file) => css.add(`/${file}`));
    if (chunk.file.endsWith('.js')) js.add(`/${chunk.file}`);
  };
  visit(entry);

  return { css: [...css], js: [...js] };
}
