import { useCallback, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, CheckCheck, CheckCircle2, XCircle } from 'lucide-react';
import PageShell from '@/components/ui/PageShell';
import SectionCard from '@/components/redesign/SectionCard';
import useApi from '@/hooks/useApi';
import useMutation from '@/hooks/useMutation';
import BranchService from '../../services/branchService';
import PapersApi from './PapersService';
import PaperCard from './PaperCard';
import PaperHistoryDrawer from './PaperHistoryDrawer';
import RejectDialog from './RejectDialog';
import { KIND_LABELS, STATE_LABELS, actionResultText, groupsOf, isRejectAction } from './papersModel';

const SELECT_CLASS =
  'rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] px-2 py-1.5 text-[13px] text-[var(--rd-ink)]';

const GROUP_ICONS = {
  'needs-you': AlertTriangle,
  expired: XCircle,
  'on-track': CheckCircle2,
  settled: CheckCheck,
};

/**
 * The papers board.
 *
 * Every paper on the road — mineral eTP, e-way bill, POD — sits here with the
 * time left on it. The board is quiet when things are fine and loud only when
 * a paper will not make it. Clicking the time opens what already happened to
 * that paper, so no owner ever asks "who called the truck?".
 */
export default function PapersPage() {
  const [kind, setKind] = useState('');
  const [state, setState] = useState('');
  const [branchId, setBranchId] = useState('');
  const [openPaper, setOpenPaper] = useState(null);
  const [rejectAction, setRejectAction] = useState(null);
  const [rejectBusy, setRejectBusy] = useState(false);
  const [rejectError, setRejectError] = useState(null);

  const board = useApi(
    (signal) => PapersApi.board({ kind, state, branchId }, signal),
    [kind, state, branchId],
    { scopeKey: `papers:board:${kind}:${state}:${branchId}` },
  );

  const branches = useApi(() => BranchService.listBranches(), [], { scopeKey: 'papers:branches' });

  const history = useApi(
    (signal) => PapersApi.history(openPaper?.id, signal),
    [openPaper?.id],
    { enabled: Boolean(openPaper?.id), scopeKey: `papers:history:${openPaper?.id}` },
  );

  const { mutate: runAction } = useMutation(({ action, body }) =>
    PapersApi.runAction(action, body),
  );

  const items = useMemo(() => board.data?.items || [], [board.data]);
  const counts = board.data?.counts || {};
  const groups = useMemo(() => groupsOf(items), [items]);
  const branchRows = useMemo(() => branches.data || [], [branches.data]);

  const handleAction = useCallback(
    async (action) => {
      if (isRejectAction(action)) {
        setRejectError(null);
        setRejectAction(action);
        return;
      }
      try {
        const result = await runAction({ action });
        toast.success(actionResultText(action.code, result));
        board.refetch();
      } catch (error) {
        toast.error(error?.message || 'That did not go through. Try again.');
      }
    },
    [board, runAction],
  );

  const confirmReject = useCallback(
    async (reason) => {
      setRejectBusy(true);
      setRejectError(null);
      try {
        const result = await runAction({ action: rejectAction, body: { reason } });
        toast.success(actionResultText(rejectAction?.code, result));
        setRejectAction(null);
        board.refetch();
      } catch (error) {
        setRejectError(error?.message || 'The portal did not accept the rejection.');
      } finally {
        setRejectBusy(false);
      }
    },
    [board, rejectAction, runAction],
  );

  const summary = [
    counts.AT_RISK ? `${counts.AT_RISK} will not make it` : '',
    counts.EXPIRED ? `${counts.EXPIRED} expired` : '',
    counts.ON_TRACK ? `${counts.ON_TRACK} on track` : '',
    counts.ACTED ? `${counts.ACTED} acted on` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <PageShell
      title="Papers"
      subtitle="Every eTP, e-way bill and POD on the road, with the time left on it."
      count={items.length}
      freshnessAt={board.data?.asOf}
      filters={
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[13px] text-[var(--rd-ink-2)]" htmlFor="papers-kind">
            Kind
          </label>
          <select
            id="papers-kind"
            className={SELECT_CLASS}
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="">All kinds</option>
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <label className="text-[13px] text-[var(--rd-ink-2)]" htmlFor="papers-state">
            State
          </label>
          <select
            id="papers-state"
            className={SELECT_CLASS}
            value={state}
            onChange={(event) => setState(event.target.value)}
          >
            <option value="">All states</option>
            {Object.entries(STATE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <label className="text-[13px] text-[var(--rd-ink-2)]" htmlFor="papers-branch">
            Branch
          </label>
          <select
            id="papers-branch"
            className={SELECT_CLASS}
            value={branchId}
            onChange={(event) => setBranchId(event.target.value)}
          >
            <option value="">All branches</option>
            {branchRows.map((branch) => (
              <option key={branch._id || branch.id} value={branch._id || branch.id}>
                {branch.name || branch.branchName || 'Branch'}
              </option>
            ))}
          </select>
        </div>
      }
      footer={summary || null}
    >
      {board.error ? (
        <p className="text-[13px] text-[var(--rd-act-ink)]">
          {board.errorInfo?.message || 'The papers could not be loaded. Try again.'}
        </p>
      ) : null}

      {board.loading && !items.length ? (
        <p className="text-[13px] text-[var(--rd-ink-2)]">Loading the papers…</p>
      ) : null}

      {!board.loading && !items.length && !board.error ? (
        <SectionCard icon={CheckCircle2} tone="good" title="Nothing needs you">
          <p className="m-0 text-[13px] text-[var(--rd-ink-2)]">
            Every paper on the road is valid and on time. This page stays quiet until something is
            about to run out.
          </p>
        </SectionCard>
      ) : null}

      {groups.map((group) => {
        const Icon = GROUP_ICONS[group.key] || CheckCircle2;
        return (
          <div key={group.key} className="mb-4">
            <SectionCard
              icon={Icon}
              tone={group.tone}
              title={group.title}
              meta={`${group.items.length}`}
            >
              <div className="flex flex-col gap-3">
                {group.items.map((paper) => (
                  <PaperCard
                    key={paper.id}
                    paper={paper}
                    now={Date.now()}
                    busy={false}
                    onAction={handleAction}
                    onOpen={setOpenPaper}
                  />
                ))}
              </div>
            </SectionCard>
          </div>
        );
      })}

      <PaperHistoryDrawer
        paper={openPaper}
        events={history.data?.events || []}
        loading={history.loading}
        error={history.error}
        onClose={() => setOpenPaper(null)}
      />

      <RejectDialog
        open={Boolean(rejectAction)}
        subject={openPaper?.number}
        busy={rejectBusy}
        error={rejectError}
        onCancel={() => setRejectAction(null)}
        onConfirm={confirmReject}
      />
    </PageShell>
  );
}
