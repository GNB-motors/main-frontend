import { createElement, lazy, useState } from 'react';

/**
 * A lazy route component that can be loaded ahead of its first render.
 *
 * Plain React.lazy always suspends once, even when its chunk is already in
 * memory. That is wrong for a prerendered page: hydration would start with a
 * suspended boundary, and any update that reaches it first makes React throw
 * the server HTML away and show the loading fallback. After `preload()` has
 * resolved, the component renders synchronously, so hydration finishes in one
 * pass against the HTML the build produced.
 *
 * Without `preload()` it behaves exactly like React.lazy.
 */
export default function lazyPage(load) {
  let Loaded = null;
  const remember = (module) => {
    Loaded = module.default;
    return module;
  };
  const Lazy = lazy(() => load().then(remember));

  // The choice is made once per mount. Switching from Lazy to Loaded on a later
  // render would change the element type and remount the whole page.
  function Page(props) {
    const [Component] = useState(() => Loaded ?? Lazy);
    return createElement(Component, props);
  }
  Page.preload = () => load().then(remember);
  return Page;
}
