import { useEffect, useMemo, useState } from 'react';
import DataTable from '../../components/ui/DataTable';
import EnterprisePagination from '../../components/ui/EnterprisePagination';
import CellHint from '../../components/ui/CellHint';
import { Skeleton } from '../../components/ui/skeleton';
import { useApi } from '../../hooks/useApi';
import { useActiveBranch } from '../../contexts/BranchContext';
import { PerformanceApi } from '../../api/performance';
import {
  cellReason,
  cellSource,
  cellUnit,
  formatCellValue,
  isUnknownCell,
} from '../Performance/performanceCells';
import OpsCard from '../TripOps/shared/OpsCard';
import OpsNote from '../TripOps/shared/OpsNote';
import OpsPill from '../TripOps/shared/OpsPill';
import { isNotFound } from '../TripOps/shared/opsErrors';
import { istDayString } from '../../utils/dateUtils';
import { DrivingDnaService } from './DrivingDnaService';
import { numberText } from './fairDnaModel';
import '../../components/learning/reviewSurfaces.css';
import '../TripOps/shared/tripOps.css';

/** The most rows a performance read serves in one call (its validator's cap). */
const PERF_LIMIT = 200;

/**
 * Per kind: the words, and the recorded performance read that fills the table
 * beside (or, until the fair list is served, instead of) the fair verdicts.
 */
const KINDS = {
  driver: {
    one: 'Driver',
    many: 'drivers',
    unnamed: 'Driver not named',
    perf: (params, signal) => PerformanceApi.drivers(params, signal),
    perfRows: (d) => d?.drivers ?? [],
    perfId: (d) => String(d.driverId),
    perfName: (d) => d.name,
    perfSub: (d) => (d.vehicles ?? []).filter(Boolean).join(' · ') || 'No truck in this period',
    perfColumns: [
      { key: 'dnaScore', label: 'DNA score', decimals: 0 },
      { key: 'harshPer100Km', label: 'Harsh / 100 km', decimals: 1 },
      { key: 'idlePct', label: 'Idle share', decimals: 1 },
    ],
  },
  vehicle: {
    one: 'Truck',
    many: 'trucks',
    unnamed: 'Truck not named',
    perf: (params, signal) => PerformanceApi.vehicles(params, signal),
    perfRows: (d) => d?.vehicles ?? [],
    perfId: (v) => String(v.vehicleId),
    perfName: (v) => v.registration,
    perfSub: () => null,
    perfColumns: [
      { key: 'kmPerL', label: 'km/L', decimals: 2 },
      { key: 'idlePct', label: 'Idle share', decimals: 1 },
      { key: 'overRevPct', label: 'Over-rev', decimals: 1 },
    ],
  },
};

/** One recorded reading: the number, `—` with its reason when there is none, estimates dashed. */
function PerfValue({ cell, decimals }) {
  if (isUnknownCell(cell)) {
    return (
      <span className="tops-missing" title={cellReason(cell)}>
        —<span className="sr-only">{cellReason(cell)}</span>
      </span>
    );
  }
  const estimated = cellSource(cell) === 'estimated';
  return (
    <span
      className={`ir-num${estimated ? ' ir-est' : ''}`}
      title={estimated ? 'Estimated' : undefined}
    >
      {formatCellValue(cell, decimals)}
      {cellUnit(cell) === '%' ? '%' : ''}
    </span>
  );
}

function Verdict({ row }) {
  if (!row.compared) return <span className="ir-caption">Not enough driving</span>;
  if (!row.worse && !row.better) return <OpsPill>No clear difference</OpsPill>;
  return (
    <span className="ir-verdict">
      {row.worse ? <OpsPill tone="warn">{row.worse} worse</OpsPill> : null}
      {row.better ? <OpsPill tone="ok">{row.better} better</OpsPill> : null}
    </span>
  );
}

/** The measures that came out worse, biggest gap first, on one line. */
function WorseOn({ row }) {
  const worse = (row.metrics || [])
    .filter((m) => m.grade === 'WORSE')
    .sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0));
  if (!worse.length) return <span className="tops-missing">—</span>;
  const lines = worse.map((m) => `${m.label} · ${numberText(m.ratio)}× peers`);
  if (worse.length === 1) return <span>{lines[0]}</span>;
  return (
    <CellHint
      label="Worse than peers on"
      details={lines}
      ariaLabel={`Worse than peers on ${lines.join(', ')}`}
    >
      {worse[0].label} <span className="ir-more">+{worse.length - 1}</span>
    </CellHint>
  );
}

/**
 * Every driver (or truck) of the window: the like-for-like verdicts against
 * peers, beside the recorded DNA score, harsh events and idling. A row opens
 * that subject's full comparison.
 *
 * The fair list is the newer read. Until the server serves it (a 404), the
 * recorded performance figures fill the table on their own; when those are
 * off too, the plain roster does, names only — every row still opens.
 */
export default function FairDnaList({ kind = 'driver', days = 30, onOpen }) {
  const { activeBranch } = useActiveBranch();
  const k = KINDS[kind] || KINDS.driver;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const reportWindow = useMemo(() => {
    const to = new Date();
    return { from: new Date(+to - days * 86400000).toISOString(), to: to.toISOString() };
  }, [days]);
  const scope = `${kind}:${days}:${activeBranch?._id || 'all'}`;

  const fair = useApi(
    (signal) => DrivingDnaService.getFairList(kind, reportWindow, signal),
    [kind, reportWindow.from, activeBranch?._id],
    { scopeKey: scope },
  );
  // The performance reads take IST days (YYYY-MM-DD), not instants, and serve 50 rows unless asked.
  const perf = useApi(
    (signal) =>
      k.perf(
        {
          from: istDayString(reportWindow.from),
          to: istDayString(reportWindow.to),
          limit: PERF_LIMIT,
        },
        signal,
      ),
    [kind, reportWindow.from, activeBranch?._id],
    { scopeKey: scope },
  );
  const fairMissing = isNotFound(fair.error);
  const perfFailed = Boolean(perf.error) && !perf.data;
  const roster = useApi(
    (signal) => DrivingDnaService.getSubjects(kind, signal),
    [kind, activeBranch?._id, fairMissing && perfFailed],
    { enabled: fairMissing && perfFailed, scopeKey: `${kind}:${activeBranch?._id || 'all'}` },
  );

  const mode = !fairMissing ? 'fair' : perfFailed ? 'roster' : 'perf';
  const perfById = useMemo(
    () => new Map(k.perfRows(perf.data).map((d) => [k.perfId(d), d])),
    [k, perf.data],
  );

  const allRows = useMemo(() => {
    if (mode === 'fair') {
      return (fair.data?.subjects || []).map((s) => {
        const p = perfById.get(String(s.id));
        return {
          ...s,
          name: s.name || (p && k.perfName(p)),
          sub: p ? k.perfSub(p) : null,
          perf: p,
        };
      });
    }
    if (mode === 'perf') {
      return k.perfRows(perf.data).map((p) => ({
        id: k.perfId(p),
        name: k.perfName(p),
        sub: k.perfSub(p),
        perf: p,
      }));
    }
    return roster.data || [];
  }, [mode, fair.data, perf.data, roster.data, perfById, k]);

  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      q
        ? allRows.filter((r) => `${r.name || ''} ${r.sub || ''}`.toLowerCase().includes(q))
        : allRows,
    [allRows, q],
  );

  useEffect(() => {
    setPage(1);
  }, [kind, days, q, pageSize]);

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize);

  const loading = mode === 'fair' ? fair.loading : mode === 'perf' ? perf.loading : roster.loading;
  const error = mode === 'fair' ? fair.error : mode === 'roster' ? roster.error : null;
  const retry = mode === 'fair' ? fair.refetch : mode === 'perf' ? perf.refetch : roster.refetch;
  // In fair mode the recorded figures are extra: shown while they load, left out if they fail.
  const showPerf = mode === 'perf' || (mode === 'fair' && !perfFailed);

  const columns = [
    {
      key: 'name',
      label: k.one,
      render: (r) => (
        <span className="ir-subject-cell">
          <span className="ir-subject">{r.name || k.unnamed}</span>
          {r.sub ? <span className="ir-subject-sub">{r.sub}</span> : null}
        </span>
      ),
    },
    ...(showPerf
      ? k.perfColumns.map((c) => ({
          key: c.key,
          label: c.label,
          align: 'right',
          render: (r) =>
            r.perf ? (
              <PerfValue cell={r.perf[c.key]} decimals={c.decimals} />
            ) : perf.loading ? (
              <Skeleton className="ir-cell-skel" aria-hidden="true" />
            ) : (
              <span className="tops-missing">—</span>
            ),
        }))
      : []),
    ...(mode === 'fair'
      ? [
          {
            key: 'totalKm',
            label: 'Km matched',
            align: 'right',
            render: (r) => <span className="ir-num">{numberText(r.totalKm)} km</span>,
          },
          { key: 'verdict', label: 'Result vs peers', render: (r) => <Verdict row={r} /> },
          { key: 'worseOn', label: 'Worse than peers on', render: (r) => <WorseOn row={r} /> },
          {
            key: 'compared',
            label: 'Measures compared',
            align: 'right',
            render: (r) => (
              <span className="ir-num">
                {r.compared} of {(r.metrics || []).length}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'actions',
      label: '',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          className="ir-link"
          aria-label={`Open the comparison for ${r.name || k.unnamed}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(r.id, r.name);
          }}
        >
          View →
        </button>
      ),
    },
  ];

  const who = kind === 'vehicle' ? 'truck' : 'driver';
  return (
    <div className="ir-surface ir-stack">
      {mode === 'perf' ? (
        <OpsNote>
          Like-for-like results against peers on the same roads appear in this table once the server
          is updated. Until then it shows each {who}&apos;s recorded figures. Open any {who} to see
          their full comparison.
        </OpsNote>
      ) : mode === 'roster' ? (
        <OpsNote>
          Results per {who} appear in this table once the server is updated. Open any {who} to see
          their full comparison now.
        </OpsNote>
      ) : null}
      <OpsCard flush>
        <DataTable
          className="ui-design tops-data-table ir-fair-list"
          columns={columns}
          rows={pageRows}
          rowKey={(r) => r.id}
          loading={loading}
          error={error}
          onRetry={retry}
          onRowClick={(r) => onOpen(r.id, r.name)}
          toolbarLead={
            <>
              <h3 className="tops-card-title">Fair comparison · {k.many}</h3>
              <p className="tops-card-sub">
                Each of your {k.many} against peers on the same roads, traffic, loads, slopes and
                truck models. The {who} is left out of their own baseline.
              </p>
            </>
          }
          toolbarExtra={
            <input
              type="search"
              className="tops-input ir-search"
              aria-label={`Search ${k.many}`}
              placeholder={kind === 'vehicle' ? 'Search trucks' : 'Search drivers or trucks'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          }
          total={total}
          pagination={
            total > 0 ? (
              <EnterprisePagination
                page={page}
                totalPages={totalPages}
                totalItems={total}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            ) : null
          }
          emptyTitle={
            q ? `No ${k.one.toLowerCase()} matches the search` : `No ${k.many} to compare yet`
          }
          emptyHint={
            q
              ? 'Try part of the name or the plate.'
              : `A ${who} appears once their trips in this period are recorded. Try a longer period.`
          }
        />
      </OpsCard>
    </div>
  );
}
