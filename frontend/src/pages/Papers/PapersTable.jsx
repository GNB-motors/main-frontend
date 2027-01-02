import { useState } from 'react';
import CellHint from '@/components/ui/CellHint';
import DataTable from '@/components/ui/DataTable';
import EnterprisePagination from '@/components/ui/EnterprisePagination';
import useCopy from '@/i18n/useCopy';
import OpsPill from '../TripOps/shared/OpsPill';
import PaperNextStep from './PaperNextStep';
import PAPERS_COPY from './copy';
import {
  arrival,
  autopilot,
  kindText,
  shownState,
  stateText,
  stateTone,
  timeLeft,
  whenText,
} from './papersModel';

const PAGE_SIZES = [15, 25, 50, 100];

/**
 * The papers of one tab, one line each. A row opens the paper; its last cell is
 * the one step that paper needs. The status column shows only on the tabs that
 * mix statuses.
 */
export default function PapersTable({
  tab,
  papers,
  now,
  busy,
  toolbarTarget,
  emptyTitle,
  emptyHint,
  emptyAction,
  onOpen,
  onAct,
}) {
  const { t, locale } = useCopy(PAPERS_COPY);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const missing = <span className="tops-missing">{t('notOnRecord')}</span>;

  const columns = [
    {
      key: 'truck',
      label: t('colTruck'),
      render: (paper) => (
        <button
          type="button"
          className="papers-truck"
          aria-label={t('openPaper', {
            paper: [kindText(paper.kind, t), paper.number].filter(Boolean).join(' '),
            truck: paper.vehicleReg || t('notOnRecord'),
          })}
          onClick={(event) => {
            event.stopPropagation();
            onOpen(paper.id);
          }}
        >
          {paper.vehicleReg || missing}
        </button>
      ),
    },
    { key: 'paper', label: t('colPaper'), render: (paper) => kindText(paper.kind, t) },
    {
      key: 'number',
      label: t('colNumber'),
      render: (paper) =>
        paper.number ? <span className="tops-mono papers-number">{paper.number}</span> : missing,
    },
    {
      key: 'left',
      label: t('colLeft'),
      render: (paper) => {
        const left = timeLeft(paper, now, t);
        return <span className={`papers-left papers-left--${left.tone}`}>{left.text}</span>;
      },
    },
    {
      key: 'ends',
      label: t('colEnds'),
      render: (paper) => whenText(paper.deadlineAt, locale, now) || '—',
    },
    {
      key: 'arrival',
      label: t('colArrival'),
      render: (paper) => {
        const eta = arrival(paper, now, t, locale);
        const details = [
          eta.latest ? t('arrivalLatestBy', { when: eta.latest }) : '',
          eta.late ? t('arrivalLate', { time: eta.late }) : '',
          eta.reason,
        ].filter(Boolean);
        const text = (
          <span className={eta.known ? (eta.late ? 'papers-late' : '') : 'tops-missing'}>
            {eta.text}
          </span>
        );
        if (!details.length) return text;
        return (
          <CellHint
            label={t('colArrival')}
            value={eta.text}
            details={details}
            ariaLabel={[t('colArrival'), eta.text, ...details].join(' · ')}
          >
            {text}
          </CellHint>
        );
      },
    },
    tab === 'all' || tab === 'settled'
      ? {
          key: 'status',
          label: t('colStatus'),
          render: (paper) => {
            const state = shownState(paper, now);
            return (
              <OpsPill small tone={stateTone(state)}>
                {stateText(state, t)}
              </OpsPill>
            );
          },
        }
      : {
          key: 'autopilot',
          label: t('colAutopilot'),
          render: (paper) => {
            const pilot = autopilot(paper, t);
            return (
              <CellHint
                label={t('colAutopilot')}
                value={pilot.text}
                details={[pilot.why]}
                ariaLabel={[t('colAutopilot'), pilot.text, pilot.why].join(' · ')}
              >
                <OpsPill small tone={pilot.on ? 'info' : 'neutral'}>
                  {pilot.text}
                </OpsPill>
              </CellHint>
            );
          },
        },
    {
      key: 'actions',
      label: t('colNext'),
      align: 'right',
      render: (paper) => (
        <PaperNextStep
          paper={paper}
          now={now}
          busy={busy}
          onOpen={() => onOpen(paper.id)}
          onAct={(action) => onAct(paper, action)}
        />
      ),
    },
  ];

  // A paper can leave the list between two reads: never stand on a page that is gone.
  const totalPages = Math.max(1, Math.ceil(papers.length / pageSize));
  const current = Math.min(page, totalPages);
  const rows = papers.slice((current - 1) * pageSize, current * pageSize);

  return (
    <DataTable
      columnPrefsKey="papers"
      columns={columns}
      rows={rows}
      rowKey={(paper) => paper.id}
      total={papers.length}
      onRowClick={(paper) => onOpen(paper.id)}
      toolbarTarget={toolbarTarget}
      emptyTitle={emptyTitle}
      emptyHint={emptyHint}
      emptyAction={emptyAction}
      pagination={
        papers.length > PAGE_SIZES[0] ? (
          <EnterprisePagination
            page={current}
            totalPages={totalPages}
            totalItems={papers.length}
            pageSize={pageSize}
            pageSizeOptions={PAGE_SIZES}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        ) : null
      }
    />
  );
}
