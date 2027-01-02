import { lazy, Suspense } from 'react';
import useHydrated from '../hooks/useHydrated.js';

// react-toastify ships in its own chunk; toasts keep working as soon as it
// arrives and nothing in the shell toasts during the first paint anyway.
const ToastHost = lazy(() => import('./ToastHost.jsx'));

// The toast container is browser-only UI. It stays out of the prerendered HTML
// and mounts right after hydration; on a plain client mount it loads at once.
export default function DeferredToastHost() {
  const hydrated = useHydrated();
  return <Suspense fallback={null}>{hydrated ? <ToastHost /> : null}</Suspense>;
}
