import { useEffect, useState } from 'react';
import PageShell from '../../components/ui/PageShell';
import EmptyState from '../../components/cluster/EmptyState';
import TollsService from '../../services/TollsService';
import PlazaMasterTab from './PlazaMasterTab';
import RankingTab from './RankingTab';
import { completenessLine, crossingMoney, inr } from './tollsView';
import './TollsPage.css';

const TABS = [
  { key: 'plazas', label: 'Plaza master' },
  { key: 'crossings', label: 'Crossings' },
  { key: 'report', label: 'Vehicle report' },
  { key: 'ranking', label: 'Driver ranking' },
];
const LIMIT = 100;
const CURRENT_MONTH = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  return `${parts.find((part) => part.type === 'year').value}-${parts.find((part) => part.type === 'month').value}`;
};

export default function TollsPage() {
  const [tab, setTab] = useState('plazas');
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [page, setPage] = useState(1);
  const [crossingCursors, setCrossingCursors] = useState([null]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const cursor = tab === 'crossings' ? crossingCursors[page - 1] : null;

  // Tabs load independently so a tariff failure cannot hide crossings.
  // Abort and ignore older responses when the month, page or tab changes.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    setData(null);
    const request =
      tab === 'plazas'
        ? TollsService.listPlazas({ page, limit: LIMIT }, controller.signal)
        : tab === 'crossings'
          ? TollsService.getCrossings(
              { month, limit: LIMIT, ...(cursor ? { cursor } : {}) },
              controller.signal,
            )
          : TollsService.getReport({ month }, controller.signal);
    request
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active && err.name !== 'CanceledError') setError(err.message || 'Could not load tolls');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [tab, month, page, cursor, retry]);

  const rows = data?.rows || [];
  const paginated = tab === 'plazas' || tab === 'crossings';
  const total = paginated
    ? data?.total || 0
    : tab === 'report'
      ? data?.vehicles?.length || 0
      : data?.drivers?.length || 0;
  const footer =
    loading || error
      ? null
      : paginated
        ? `Showing ${rows.length ? (page - 1) * LIMIT + 1 : 0}–${(page - 1) * LIMIT + rows.length} of ${total}`
        : completenessLine(
            tab === 'report' ? data?.vehicles : data?.drivers,
            tab === 'report' ? 'vehicle' : 'driver group',
          );

  return (
    <PageShell
      title="Tolls"
      count={loading || error ? null : total}
      subtitle="Published toll tariffs, crossings detected on trips, and toll charges from the expense ledger."
      filters={
        <div className="tolls-filters">
          <div className="tolls-tabs">
            {TABS.map((item) => (
              <button
                key={item.key}
                className={`tolls-tab${tab === item.key ? ' tolls-tab--on' : ''}`}
                onClick={() => {
                  if (item.key === tab) return;
                  setLoading(true);
                  setError(null);
                  setTab(item.key);
                  setPage(1);
                  setCrossingCursors([null]);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          {tab !== 'plazas' && (
            <label className="tolls-window" htmlFor="tolls-month">
              Month (IST)
              <input
                id="tolls-month"
                aria-label="Toll month"
                type="month"
                value={month}
                onChange={(event) => {
                  if (event.target.value) {
                    if (event.target.value === month) return;
                    setLoading(true);
                    setError(null);
                    setMonth(event.target.value);
                    setPage(1);
                    setCrossingCursors([null]);
                  }
                }}
              />
            </label>
          )}
        </div>
      }
      footer={footer}
    >
      {error ? (
        <div className="tolls-banner tolls-banner--bad" role="alert">
          {error}{' '}
          <button className="tolls-link" onClick={() => setRetry((value) => value + 1)}>
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="tolls-loading">Reading tolls…</div>
      ) : tab === 'plazas' ? (
        rows.length ? (
          <PlazaMasterTab plazas={rows} />
        ) : (
          <EmptyState
            title="No published toll tariffs on file"
            hint="Imported NHAI and state toll tariffs appear here once loaded."
          />
        )
      ) : tab === 'crossings' ? (
        <CrossingsTab rows={rows} />
      ) : tab === 'report' ? (
        <ReportTab report={data || {}} />
      ) : (
        <RankingTab ranking={data} />
      )}
      {paginated && !loading && !error && total > LIMIT && (
        <nav className="tolls-pagination" aria-label="Toll pages">
          <button
            className="tolls-tab"
            disabled={page === 1}
            onClick={() => {
              setLoading(true);
              setPage((value) => value - 1);
            }}
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.ceil(total / LIMIT)}
          </span>
          <button
            className="tolls-tab"
            disabled={page * LIMIT >= total || (tab === 'crossings' && !data?.nextCursor)}
            onClick={() => {
              setLoading(true);
              if (tab === 'crossings')
                setCrossingCursors((values) => [...values.slice(0, page), data.nextCursor]);
              setPage((value) => value + 1);
            }}
          >
            Next
          </button>
        </nav>
      )}
    </PageShell>
  );
}

function CrossingsTab({ rows }) {
  if (!rows.length)
    return (
      <EmptyState
        title="No toll crossings in this month"
        hint="Select the month of the trip. Detected crossings appear even when their tariff is unknown."
      />
    );
  return (
    <table className="tolls-table">
      <thead>
        <tr>
          <th>Vehicle</th>
          <th>Plaza</th>
          <th>Direction</th>
          <th>When (IST)</th>
          <th className="num">Crossing estimate</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row._id}>
            <td>{row.registrationNumber || 'Unassigned vehicle'}</td>
            <td>{row.plazaName || row.plazaKey || 'Unmapped toll booth'}</td>
            <td>
              {row.direction === 'RETURN'
                ? 'Return'
                : row.direction === 'ONWARD'
                  ? 'Onward'
                  : 'Unknown'}
            </td>
            <td>
              {row.crossedAt
                ? new Date(row.crossedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
                : '—'}
            </td>
            <td className="num">
              {crossingMoney(row).text}
              {row.reconciled && <div className="tolls-sub">Reconciled with a bill</div>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ReportTab({ report }) {
  const rows = report.vehicles || [];
  if (!rows.length)
    return (
      <EmptyState
        title="No toll charges in this window"
        hint="Toll estimates and accepted bills appear here for the selected month. Unknown amounts remain unpriced."
      />
    );
  return (
    <table className="tolls-table">
      <thead>
        <tr>
          <th>Vehicle</th>
          <th className="num">Charges</th>
          <th className="num">Known amount</th>
          <th className="num">Unreconciled estimates</th>
          <th className="num">Unknown</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.vehicleId || 'none'}>
            <td>{row.registrationNumber || 'Unassigned vehicle'}</td>
            <td className="num">{row.charges}</td>
            <td className="num">
              {inr(row.knownInr)}
              {!row.complete && <span className="tolls-flag">lower bound</span>}
            </td>
            <td className="num">{row.unreconciledEstimates}</td>
            <td className="num">{row.unknownPasses || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
