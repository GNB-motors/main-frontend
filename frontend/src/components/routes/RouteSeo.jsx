import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import syncHead from '../../seo/syncHead.js';

// Keeps the tab title and the head tags in step with the route. The document
// head is outside React's tree, so this is a real effect, not derived state.
export default function RouteSeo() {
  const { pathname } = useLocation();
  useEffect(() => {
    syncHead(document, pathname);
  }, [pathname]);
  return null;
}
