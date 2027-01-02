import { useState } from 'react';
import { toast } from 'react-toastify';
import { RefreshCw } from 'lucide-react';
import DesignPage from '@/components/ui/DesignPage';
import EmptyState from '@/components/cluster/EmptyState';
import useApi from '@/hooks/useApi';
import useMutation from '@/hooks/useMutation';
import useUrlFilter from '@/hooks/useUrlFilter';
import useCopy from '@/i18n/useCopy';
import BranchService from '../../services/branchService';
import useNow from '../TripOps/Downtime/useNow';
import OpsTabs from '../TripOps/shared/OpsTabs';
import { opsErrorMessage } from '../TripOps/shared/opsErrors';
import useUrlTab from '../TripOps/shared/useUrlTab';
import PaperActionDialog from './PaperActionDialog';
import PaperDrawer from './PaperDrawer';
import PapersError from './PapersError';
import PapersFilters from './PapersFilters';
import PapersService from './PapersService';
import PapersSkeleton from './PapersSkeleton';
import PapersStats from './PapersStats';
import PapersTable from './PapersTable';
import PAPERS_COPY from './copy';
import { actionOutcome, formOf } from './paperActions';
import { KINDS, TABS, boardSummary, filterPapers, papersOfTab } from './papersModel';
import './papers.css';

/**
 * The papers board: every mining pass, e-way bill and POD with the time left on
 * it. The first tab is the papers that need a person; the rest stay quiet.
 */
export default function PapersPage() {
  const { t } = useCopy(PAPERS_COPY);
  const now = useNow();
  const [tab, setTab] = useUrlTab(TABS);
  const [kind, setKind] = useUrlFilter('kind', '', ['', ...KINDS]);
  const [branchId, setBranchId] = useUrlFilter('branch');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  // The form a step needs first: { paper, action } | null.
  const [form, setForm] = useState(null);
  const [toolbar, setToolbar] = useState(null);

  const board = useApi((signal) => PapersService.wholeBoard({ branchId }, signal), [branchId], {
    scopeKey: `papers:board:${branchId}`,
  });
  const branches = useApi(() => BranchService.listBranches(), [], { scopeKey: 'papers:branches' });
  const send = useMutation(({ action, body }) => PapersService.runAction(action, body));

  const papers = board.data?.items || [];
  const shown = filterPapers(papers, { kind, query });
  const summary = boardSummary(shown, now);
  const rows = papersOfTab(shown, tab, now);
  const openPaper = papers.find((paper) => paper.id === openId) || null;
  const filtered = Boolean(kind || query.trim());

  async function run(action, body) {
    try {
      const outcome = actionOutcome(action, await send.mutate({ action, body }), t);
      if (outcome.ok) {
        toast.success(outcome.text);
        setForm(null);
        board.refetch();
      }
      return outcome;
    } catch (error) {
      return { ok: false, text: opsErrorMessage(error) || t('actionFail') };
    }
  }

  async function start(paper, action) {
    if (formOf(action)) {
      setForm({ paper, action });
      return;
    }
    const outcome = await run(action);
    if (!outcome.ok) toast.error(outcome.text);
  }

  const dialog = form ? (
    <PaperActionDialog
      key={`${form.paper.id}:${form.action.code}`}
      paper={form.paper}
      action={form.action}
      nested={Boolean(openPaper)}
      busy={send.loading}
      onClose={() => setForm(null)}
      onConfirm={(body) => run(form.action, body)}
    />
  ) : null;

  const emptyAction = filtered ? (
    <button
      type="button"
      className="tops-btn tops-btn--sm"
      onClick={() => {
        setKind('');
        setQuery('');
      }}
    >
      {t('clearFilters')}
    </button>
  ) : null;

  let content;
  if (board.error && !board.data) {
    content = (
      <PapersError title={t('loadFail')} error={board.error} onRetry={board.refetch} card />
    );
  } else if (!board.data) {
    content = <PapersSkeleton />;
  } else if (!papers.length && !branchId) {
    content = (
      <section className="tops-card">
        <EmptyState variant="page" title={t('empty_all')} hint={t('emptyHint_all')} />
      </section>
    );
  } else {
    content = (
      <>
        {board.error ? (
          <PapersError title={t('loadFail')} error={board.error} onRetry={board.refetch} />
        ) : null}
        <PapersStats summary={summary} now={now} onOpen={setOpenId} />
        <OpsTabs
          label={t('tabs')}
          active={tab}
          onChange={setTab}
          tabs={TABS.map((id) => ({ id, label: t(`tab_${id}`), count: summary.counts[id] }))}
        />
        <section className="fleet-workspace" aria-label={t(`tab_${tab}`)} aria-busy={board.loading}>
          <div className="fleet-toolbar" role="group" aria-label={t('filters')}>
            <PapersFilters
              query={query}
              onQuery={setQuery}
              kind={kind}
              onKind={setKind}
              branchId={branchId}
              onBranch={setBranchId}
              branches={branches.data || []}
            />
            <div className="papers-toolbar-end" ref={setToolbar} />
          </div>
          <PapersTable
            key={`${tab}:${kind}:${branchId}`}
            tab={tab}
            papers={rows}
            now={now}
            busy={send.loading}
            toolbarTarget={toolbar}
            emptyTitle={t(filtered ? 'emptyMatch' : `empty_${tab}`)}
            emptyHint={t(filtered ? 'emptyMatchHint' : `emptyHint_${tab}`)}
            emptyAction={emptyAction}
            onOpen={setOpenId}
            onAct={start}
          />
        </section>
      </>
    );
  }

  return (
    <DesignPage
      className="papers"
      title={t('title')}
      subtitle={t('subtitle')}
      count={board.data ? papers.length : null}
      freshnessAt={board.data?.asOf}
      actions={
        <button
          type="button"
          className="tops-btn"
          disabled={board.loading}
          onClick={() => board.refetch()}
        >
          <RefreshCw size={14} aria-hidden="true" className={board.loading ? 'papers-spin' : ''} />
          {t(board.loading && board.data ? 'refreshing' : 'refresh')}
        </button>
      }
    >
      {content}
      {openPaper ? (
        <PaperDrawer
          key={openPaper.id}
          paper={openPaper}
          now={now}
          asOf={board.data?.asOf}
          busy={send.loading}
          onAct={start}
          onClose={() => setOpenId(null)}
        >
          {dialog}
        </PaperDrawer>
      ) : (
        dialog
      )}
    </DesignPage>
  );
}
