import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Bell, ChevronRight, X, CheckCheck } from 'lucide-react';
import { useFeatureFlags } from '../contexts/FeatureFlagsContext';
import { useActiveBranch } from '../contexts/BranchContext';
import useApi from '../hooks/useApi';
import { getInbox, acknowledgeAll } from '../services/AlertInboxService';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from './ui/sheet.jsx';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { canAccess } = useFeatureFlags();
  const { branchId } = useActiveBranch();
  const enabled = canAccess('fleetIntelligence');
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [actionError, setActionError] = React.useState(null);
  const { data, refetch, error } = useApi((signal) => getInbox({ signal }), [branchId], {
    enabled,
    scopeKey: branchId || 'enterprise',
  });
  const seen = React.useRef({ scope: branchId, ids: null });
  if (seen.current.scope !== branchId) seen.current = { scope: branchId, ids: null };
  React.useEffect(() => {
    if (!data) return;
    const items = data.items || [];
    const previous = seen.current.ids;
    seen.current.ids = new Set([...(previous || []), ...items.map((item) => item.id)]);
    if (!previous) return;
    const fresh = items.filter(
      (item) => !previous.has(item.id) && item.status === 'OPEN' && item.severity === 'critical',
    );
    if (fresh.length)
      toast.info(
        fresh.length === 1
          ? `${fresh[0].label}${fresh[0].subjectLabel ? ` — ${fresh[0].subjectLabel}` : ''}`
          : `${fresh.length} new critical alerts to review`,
      );
  }, [data, branchId]);
  const unread = data?.criticalCount ?? 0;
  const openCount = data?.openCount ?? 0;

  React.useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    let unsubscribe;
    import('../lib/liveStream')
      .then(({ getLiveStream }) => {
        if (!cancelled) unsubscribe = getLiveStream().subscribe('alerts', () => refetch());
      })
      .catch(() => {
        /* The next panel open retries the REST read. */
      });
    window.addEventListener('alert-inbox:updated', refetch);
    return () => {
      cancelled = true;
      unsubscribe?.();
      window.removeEventListener('alert-inbox:updated', refetch);
    };
  }, [enabled, refetch, branchId]);

  const markAllRead = async () => {
    setPending(true);
    setActionError(null);
    try {
      await acknowledgeAll();
      await refetch();
    } catch {
      setActionError('Could not mark alerts reviewed. Please try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && enabled) refetch();
      }}
    >
      <SheetTrigger className="navbar-bell relative" aria-label="Notifications">
        <Bell size={18} />
        {enabled && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
            {unread}
          </span>
        )}
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Notifications</SheetTitle>
          <SheetClose
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[var(--ds-sunk)]"
            aria-label="Close notifications"
          >
            <X size={18} />
          </SheetClose>
        </SheetHeader>
        {enabled && (
          <nav className="flex flex-col gap-1 p-3" aria-label="Notifications">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/alert-inbox');
              }}
              className="flex w-full items-center justify-between gap-3 rounded-[var(--ds-radius-md)] border border-transparent px-4 py-3 text-left transition-colors hover:border-[var(--ds-line)] hover:bg-[var(--ds-sunk)]"
            >
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold">Alert</span>
                <span className="text-xs text-muted-foreground">Fleet issues to review</span>
              </span>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
          </nav>
        )}
        {(actionError || error) && (
          <p role="alert" className="px-4 text-sm text-destructive">
            {actionError || 'Could not load alerts. Reopen notifications to try again.'}
          </p>
        )}
        {enabled && openCount > 0 && (
          <div className="mt-auto border-t border-[var(--ds-line)] p-3">
            <button
              type="button"
              disabled={pending}
              onClick={markAllRead}
              className="flex w-full items-center justify-center gap-2 rounded-[var(--ds-radius-md)] border border-[var(--ds-line)] px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-[var(--ds-sunk)]"
            >
              <CheckCheck size={15} />
              {pending ? 'Marking reviewed…' : 'Mark all alerts reviewed'}
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
