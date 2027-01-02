import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// React Router doesn't reset scroll on navigation. The marketing pages scroll
// the window, but the authenticated dashboard scrolls an inner `.page-content`
// div (DashboardLayout.jsx) that persists across routes via <Outlet />, so
// both need resetting on every path change, not just window.scrollTo.
//
// Only a change of path resets it, never the first mount: a prerendered page is
// readable before React starts, and a visitor who has already scrolled must not
// be pulled back to the top when it does.
export default function ScrollToTop() {
  const { pathname } = useLocation();
  const shownPath = useRef(pathname);
  useLayoutEffect(() => {
    if (shownPath.current === pathname) return;
    shownPath.current = pathname;
    window.scrollTo(0, 0);
    document.querySelector('.page-content')?.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
