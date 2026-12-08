import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import React from 'react';
import useUrlFilter from '@/hooks/useUrlFilter';
import { Link } from 'react-router-dom';
import {
  Bell,
  ShieldAlert,
  Truck,
  RefreshCw,
  Search,
  ArrowUpRight,
  Check,
  CheckCheck,
  X,
  Sparkles,
  FileText,
  Clock,
} from 'lucide-react';
import PageShell from '../../components/ui/PageShell.jsx';
import { Button } from '../../components/ui/button.jsx';
import { Dialog, DialogContent, DialogTitle, DialogClose } from '../../components/ui/dialog.jsx';
import { useSupportPortal } from '../../contexts/supportPortalContext';
import {
  getInbox,
  acknowledgeItem,
  acknowledgeSelected,
} from '../../services/AlertInboxService.js';
import { fleetViewService } from '../../services/fleetViewService';
import useApi from '../../hooks/useApi';
import {
  SOURCE_LABELS,
  sinceLabel,
  reviewTarget,
  filterInbox,
  subjectTitle,
} from './inboxModel.js';
import AccountLinkBanner from './AccountLinkBanner.jsx';
import IncidentsTab from './IncidentsTab.jsx';
import AlertInboxGroups from './AlertInboxGroups';
import AlertQuickFilters from './AlertQuickFilters';
import { ALERT_TYPES, alertType, groupByType, quickCounts } from './alertTypes';
import { billCheckView } from '../../utils/billCheck';

import './AlertInbox.css';
import './AlertInboxGroups.css';
import AlertPageGuide from '../../components/alerts/AlertPageGuide';

export default function AlertInboxPage() {
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);
  const [actionError, setActionError] = React.useState(null);
  const [pending, setPending] = React.useState(new Set());
  const [status, setStatus] = useUrlFilter('inboxStatus', 'OPEN', ['OPEN', 'ACKNOWLEDGED', 'ALL']);
  const [query, setQuery] = useUrlFilter('inboxSearch');
  const [severity, setSeverity] = useUrlFilter('inboxSeverity');
  const [source, setSource] = useUrlFilter('inboxSource');
  const [kind, setKind] = useUrlFilter('inboxType', '', ['', ...ALERT_TYPES.map((t) => t.key)]);
  const [topic, setTopic] = useUrlFilter('inboxTopic', '', ['', 'fuel']);
  const [detailId, setDetailId] = React.useState(null);
  const [view, setView] = useUrlFilter('inboxView', 'ALERTS', ['ALERTS', 'INCIDENTS']);
  const [ackAllOpen, setAckAllOpen] = React.useState(false);
  const [ackAllPending, setAckAllPending] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState('');
  const request = React.useRef(null);
  const mounted = React.useRef(true);
  const support = useSupportPortal();

  // The state of the vendor accounts. A 404 means the endpoint is not
  // deployed yet, and then no banner is shown at all.
  const { data: linkStateData } = useApi(
    (signal) => fleetViewService.getAccountsLinkState({ signal }),
    [],
  );
  const linkState = Array.isArray(linkStateData?.items) ? linkStateData.items : [];

  const load = React.useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    try {
      const result = await getInbox({ status: 'ALL', signal: controller.signal });
      if (!controller.signal.aborted) setData(result);
    } catch (err) {
      if (!controller.signal.aborted) setError(err?.message || 'Could not load alerts. Try again.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, [load]);

  const ack = async (id) => {
    setPending((current) => new Set(current).add(id));
    setActionError(null);
    try {
      const updated = await acknowledgeItem(id);
      if (!mounted.current) return;
      // Cancel older reads so they cannot restore an acknowledged row.
      request.current?.abort();
      setLoading(false);
      setData((current) => ({
        ...current,
        items: current.items.map((item) =>
          item.id === id ? { ...item, ...updated, status: 'ACKNOWLEDGED' } : item,
        ),
      }));
      setAnnouncement('Moved to Reviewed. The issue has not been resolved.');
    } catch (err) {
      if (mounted.current)
        setActionError(err?.message || 'Could not mark this alert as reviewed. Try again.');
    } finally {
      if (mounted.current)
        setPending((current) => {
          const next = new Set(current);
          next.delete(id);
          return next;
        });
    }
  };

  const ackEverything = async () => {
    setAckAllPending(true);
    setActionError(null);
    try {
      const result = await acknowledgeSelected(ackAllOpen);
      setAckAllOpen(false);
      await load();
      setAnnouncement(
        `${result.acknowledged} of ${result.requested} matching alerts marked as seen.`,
      );
    } catch (err) {
      if (mounted.current) {
        setActionError(err?.message || 'Could not mark the alerts as seen. Try again.');
      }
    } finally {
      if (mounted.current) setAckAllPending(false);
    }
  };

  const all =
    topic === 'fuel'
      ? filterInbox(data?.items || [], { status: 'ALL', fuelOnly: true })
      : data?.items || [];
  const open = all.filter((item) => item.status === 'OPEN');
  // Each quick-filter row counts with the other row's choice applied, so a
  // chip's number is what clicking it would show.
  const base = filterInbox(all, { status, query, source });
  const ofKind = kind ? base.filter((item) => alertType(item) === kind) : base;
  const ofSeverity = severity ? base.filter((item) => item.severity === severity) : base;
  const chipCounts = {
    all: ofKind.length,
    priority: quickCounts(ofKind).priority,
    type: quickCounts(ofSeverity).type,
  };
  const items = severity ? ofKind.filter((item) => item.severity === severity) : ofKind;
  const groups = groupByType(items);
  const filtered = Boolean(query || severity || source || kind);
  const detail = all.find((item) => item.id === detailId);
  const vehicleCount = new Set(
    open
      .filter(
        (item) => item.subjectKey && item.subjectKey !== 'ORG' && !item.subjectKey.includes(':'),
      )
      .map((item) => item.subjectKey),
  ).size;
  const reviewAction = (item) => {
    const target = reviewTarget(item);
    if (!target) return null;
    return target.ticketId ? (
      <Button
        size="sm"
        className="ai-review"
        disabled={!support.enabled}
        onClick={() => {
          setDetailId(null);
          support.openPortal(target.ticketId);
        }}
      >
        {target.label}
        <ArrowUpRight size={14} aria-hidden="true" />
      </Button>
    ) : (
      <Link className="ai-review" to={target.to}>
        {target.label}
        <ArrowUpRight size={14} aria-hidden="true" />
      </Link>
    );
  };
  const subtitle =
    topic === 'fuel'
      ? 'Open fuel reports in the current inbox queue, including reports outside the Fuel Checks date range or without a mapped position.'
      : 'Fleet issues to check, with evidence and the next step for each one.';

  return (
    <PageShell
      title="Alert Inbox"
      count={data ? open.length : null}
      subtitle={subtitle}
      className="alert-inbox"
      actions={
        <Button variant="secondary" size="sm" onClick={load} disabled={loading || pending.size > 0}>
          <RefreshCw size={14} aria-hidden="true" className={loading ? 'animate-spin' : ''} />
          {loading ? 'Refreshing…' : 'Refresh'}
        </Button>
      }
    >
      <AlertPageGuide page="inbox" />
      {topic === 'fuel' ? (
        <div className="ai-toolbar-controls">
          <span>Fuel reports · current inbox queue</span>
          <Button size="sm" variant="ghost" onClick={() => setTopic('')}>
            Show all alert topics
          </Button>
        </div>
      ) : null}

      {/* A vendor account that stopped sending data explains why the trucks
          went quiet, and carries the one button that fixes it (F6). */}
      {linkState
        .filter((account) => account.state === 'NEEDS_RELINK' || account.state === 'EXPIRING')
        .map((account) => (
          <AccountLinkBanner key={account.accountId} account={account} />
        ))}

      <div className="ai-tabs ai-views" role="group" aria-label="Inbox views">
        <button type="button" aria-pressed={view === 'ALERTS'} onClick={() => setView('ALERTS')}>
          Alerts <span>{open.length}</span>
        </button>
        <button
          type="button"
          aria-pressed={view === 'INCIDENTS'}
          onClick={() => setView('INCIDENTS')}
        >
          Incidents
        </button>
      </div>

      {view === 'INCIDENTS' ? (
        <IncidentsTab />
      ) : (
        <>
          <div className="ai-summary">
            {[
              {
                label: topic === 'fuel' ? 'Open fuel reports' : 'Open alerts',
                value: open.length,
                Icon: Bell,
              },
              {
                label: topic === 'fuel' ? 'Critical fuel reports' : 'Critical',
                value: open.filter((item) => item.severity === 'critical').length,
                Icon: ShieldAlert,
              },
              {
                label: topic === 'fuel' ? 'Vehicles with open fuel reports' : 'Vehicles affected',
                value: vehicleCount,
                Icon: Truck,
              },
            ].map(({ label, value, Icon }) => (
              <div className="ai-stat" key={label}>
                <span className="ai-stat-icon">
                  {React.createElement(Icon, { size: 19, 'aria-hidden': true })}
                </span>
                <div>
                  <span>{label}</span>
                  <strong>{data ? value : '—'}</strong>
                </div>
              </div>
            ))}
          </div>
          <section
            className="ai-panel"
            aria-label={topic === 'fuel' ? 'Fuel report queue' : 'Fleet alert queue'}
            aria-busy={loading}
          >
            <div className="ai-toolbar">
              <div className="ai-tabs" role="group" aria-label="Alert status">
                {['OPEN', 'ACKNOWLEDGED'].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={status === value}
                    onClick={() => setStatus(value)}
                  >
                    {value === 'OPEN' ? 'To review' : 'Reviewed'}{' '}
                    <span>{all.filter((item) => item.status === value).length}</span>
                  </button>
                ))}
              </div>
              <div className="ai-toolbar-controls">
                <label className="ai-search">
                  <Search size={16} aria-hidden="true" />
                  <input
                    aria-label="Search alerts"
                    placeholder="Search vehicle or issue"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <SearchableSelect
                  aria-label="Source"
                  className="ai-filter ai-filter--source"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                >
                  <option value="">All sources</option>
                  {Object.entries(SOURCE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </SearchableSelect>
                {topic === 'fuel' ? null : ackAllOpen ? (
                  <span
                    className="ai-confirm"
                    role="group"
                    aria-label="Confirm marking every alert as seen"
                  >
                    <span>{`Mark these ${ackAllOpen.length} matching alerts reviewed? Their source outcomes remain separate.`}</span>
                    <Button size="sm" onClick={ackEverything} disabled={ackAllPending}>
                      {ackAllPending ? 'Saving…' : 'Mark matching reviewed'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setAckAllOpen(false)}>
                      Cancel
                    </Button>
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ai-bulk-review"
                    onClick={() =>
                      setAckAllOpen(
                        items
                          .filter((item) => item.status === 'OPEN')
                          .slice(0, 1000)
                          .map((item) => item.id),
                      )
                    }
                    disabled={loading || !items.some((item) => item.status === 'OPEN')}
                  >
                    <CheckCheck size={14} aria-hidden="true" />
                    Mark {Math.min(
                      1000,
                      items.filter((item) => item.status === 'OPEN').length,
                    )}{' '}
                    matching reviewed
                  </Button>
                )}
              </div>
            </div>
            {data ? (
              <AlertQuickFilters
                counts={chipCounts}
                severity={severity}
                onSeverity={setSeverity}
                type={kind}
                onType={setKind}
              />
            ) : null}
            {error || actionError ? (
              <div role="alert" className="ai-error">
                {error || actionError}{' '}
                {error && (
                  <button type="button" onClick={load}>
                    Retry
                  </button>
                )}
              </div>
            ) : null}
            {!data && loading ? (
              <div role="status" className="ai-empty" aria-label="Loading your fleet alerts…">
                <span className="sr-only">Loading your fleet alerts…</span>
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    padding: 8,
                  }}
                >
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="ai-row ai-row--skeleton"
                      style={{ width: '100%', margin: 0 }}
                    >
                      <div
                        className="ai-skel-bar"
                        style={{ width: 96, height: 26, borderRadius: 6, flexShrink: 0 }}
                      />
                      <div className="ai-row-main">
                        <div className="ai-skel-bar" style={{ width: 140, height: 18 }} />
                        <div
                          className="ai-skel-bar"
                          style={{ width: '65%', height: 20, marginTop: 8 }}
                        />
                        <div
                          className="ai-skel-bar"
                          style={{ width: '90%', height: 36, marginTop: 8 }}
                        />
                        <div
                          className="ai-skel-bar"
                          style={{ width: 220, height: 14, marginTop: 8 }}
                        />
                      </div>
                      <div className="ai-row-actions">
                        <div className="ai-skel-bar" style={{ width: 70, height: 32 }} />
                        <div className="ai-skel-bar" style={{ width: 95, height: 32 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {!loading && !error && items.length === 0 ? (
              <div className="ai-empty">
                <Bell size={28} aria-hidden="true" />
                <h2>
                  {filtered
                    ? 'No matching alerts'
                    : status === 'OPEN'
                      ? topic === 'fuel'
                        ? 'No open fuel reports'
                        : 'No open inbox alerts'
                      : topic === 'fuel'
                        ? 'No reviewed fuel reports'
                        : 'No reviewed alerts'}
                </h2>
                <p>
                  {filtered
                    ? 'Try another search or clear your filters.'
                    : 'Source feeds update periodically. Review urgent incidents in their dedicated pages.'}
                </p>
                {filtered && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQuery('');
                      setSeverity('');
                      setSource('');
                      setKind('');
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            ) : null}
            {items.length > 0 ? (
              <AlertInboxGroups
                groups={groups}
                pending={pending}
                onSelect={(item) => setDetailId(item.id)}
                onReview={ack}
              />
            ) : null}
            {data && (
              <div className="ai-footer">
                Marking an item reviewed records that you checked it; it does not resolve the source
                issue.
              </div>
            )}
          </section>
        </>
      )}
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <Dialog
        open={!!detail}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDetailId(null);
        }}
      >
        {detail && (
          <DialogContent className="ai-detail">
            <header className="ai-detail-header">
              <div>
                <div className="ai-detail-header-top">
                  <span className="ai-detail-plate">
                    <Truck size={14} aria-hidden="true" />
                    {subjectTitle(detail.subjectLabel)}
                  </span>
                  <span className={`ai-priority ai-priority--${detail.severity}`}>
                    {detail.severity === 'critical'
                      ? 'Critical'
                      : detail.severity === 'caution'
                        ? 'Needs review'
                        : 'Info'}
                  </span>
                  {detail.status === 'ACKNOWLEDGED' && (
                    <span className="ai-detail-ack-badge">
                      <Check size={12} aria-hidden="true" />
                      Reviewed
                    </span>
                  )}
                </div>
                <DialogTitle className="ai-detail-title">{detail.label}</DialogTitle>
              </div>
              <DialogClose className="ai-detail-close" aria-label="Close alert details">
                <X size={18} />
              </DialogClose>
            </header>
            <div className="ai-detail-body">
              <div className="ai-detail-section-header">
                <Sparkles size={14} aria-hidden="true" className="ai-detail-icon-accent" />
                <h3>Recommended action</h3>
              </div>
              <div className="ai-detail-action-card">
                <p>{detail.wants || 'Check the reports below and confirm with your team.'}</p>
              </div>

              <div className="ai-detail-section-header">
                <FileText size={14} aria-hidden="true" className="ai-detail-icon-accent" />
                <h3>What was reported</h3>
                <span className="ai-detail-count-pill">{detail.sources?.length || 0} reports</span>
              </div>
              <div className="ai-detail-cards">
                {(detail.sources || []).map((evidence, index) => {
                  const bill = billCheckView(evidence.billCheck);
                  return (
                    <article
                      key={`${evidence.source}-${evidence.refId || index}-${evidence.at}`}
                      className="ai-detail-card"
                    >
                      <div className="ai-detail-card-head">
                        <span className="ai-detail-source-badge">
                          {SOURCE_LABELS[evidence.source] || 'Other source'}
                        </span>
                        <span className="ai-detail-time">
                          <Clock size={12} aria-hidden="true" />
                          {sinceLabel(evidence.at)}
                        </span>
                      </div>
                      <p className="ai-detail-card-text">
                        {evidence.detail || 'No additional report details were recorded.'}
                      </p>
                      {bill && (
                        <div className="ai-evidence-check">
                          <strong>Refuel bill check: {bill.label}</strong>
                          {bill.reason && <p>{bill.reason}</p>}
                        </div>
                      )}
                      {evidence.resolutionNote && (
                        <div className="ai-evidence-check">
                          <strong>Source update</strong>
                          <p>{evidence.resolutionNote}</p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
              {detail.status === 'OPEN' && (
                <p className="ai-review-explanation" id="ai-detail-review-help">
                  Finished checking the reports? Mark this alert as reviewed to move it out of To
                  review. This does not resolve the issue.
                </p>
              )}
              {actionError && (
                <p role="alert" className="ai-error">
                  {actionError}
                </p>
              )}
            </div>
            <footer className="ai-detail-footer">
              <div className="ai-detail-meta">
                <Clock size={13} aria-hidden="true" />
                <span>
                  First reported {sinceLabel(detail.firstSeenAt)} · Last activity{' '}
                  {sinceLabel(detail.lastSeenAt)}
                </span>
              </div>
              <div className="ai-detail-actions">
                <Button variant="outline" size="sm" onClick={() => setDetailId(null)}>
                  Close
                </Button>
                {reviewAction(detail)}
                {detail.status === 'OPEN' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="ai-mark-reviewed"
                    aria-describedby="ai-detail-review-help"
                    disabled={pending.has(detail.id)}
                    onClick={() => ack(detail.id)}
                  >
                    <Check size={14} aria-hidden="true" />
                    {pending.has(detail.id) ? 'Saving…' : 'Mark as reviewed'}
                  </Button>
                )}
              </div>
            </footer>
          </DialogContent>
        )}
      </Dialog>
    </PageShell>
  );
}
