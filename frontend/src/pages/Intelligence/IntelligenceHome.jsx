import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import DataTable from '../../components/ui/DataTable';
import { formatDateIST } from '../../utils/dateUtils';
import { coverageRows, featureDestination, coverageState } from './featureCoverageModel';
import '../../components/learning/reviewSurfaces.css';

export default function IntelligenceHome({ home }) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [state, setState] = useState('');
  const all = useMemo(() => coverageRows(home), [home]);
  const rows = all.filter(
    (row) =>
      (!group || row.question === group) &&
      (!state || coverageState(row).key === state) &&
      `${row.name} ${row.question} ${row.coverage?.text || ''} ${row.reasonHidden || ''}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const count = (n) =>
    typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-IN') : '—';
  const columns = [
    { key: 'name', label: 'Feature', render: (row) => <strong>{row.name}</strong> },
    { key: 'question', label: 'Helps with' },
    {
      key: 'state',
      label: 'Data status',
      render: (row) => (
        <span className={`ir-pill ir-pill--${coverageState(row).tone}`}>
          {coverageState(row).label}
        </span>
      ),
    },
    {
      key: 'recent',
      label: `Last ${home?.recentDays || 7} days`,
      align: 'right',
      render: (row) => count(row.coverage?.have),
    },
    {
      key: 'total',
      label: 'Total records',
      align: 'right',
      render: (row) => count(row.coverage?.total),
    },
    {
      key: 'reason',
      label: 'What to know',
      render: (row) => (
        <span className="ir-caption">
          {row.reasonHidden || row.reason || row.coverage?.text || 'Not counted yet'}
        </span>
      ),
    },
    {
      key: 'asOf',
      label: 'Last recorded',
      render: (row) =>
        row.asOf && Number.isFinite(Date.parse(row.asOf))
          ? formatDateIST(row.asOf)
          : 'Not recorded',
    },
    {
      key: 'page',
      label: 'Page',
      render: (row) => {
        const to = featureDestination(row);
        return to ? (
          <Link className="ir-link" to={to}>
            Open page →
          </Link>
        ) : (
          <span className="ir-caption">No page linked</span>
        );
      },
    },
  ];
  return (
    <section className="ir-surface ir-stack" aria-label="What we know">
      <p className="ir-note">
        See which features have records, where data is missing, and which page to open. Recent
        records are activity counts, not a completeness score.
      </p>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        total={all.length}
        showing={rows.length}
        activeFilters={[search.trim(), group, state].filter(Boolean).length}
        emptyTitle={all.length ? 'No features match these filters' : 'No feature counts yet'}
        emptyHint={
          all.length
            ? 'Change the search or clear a filter.'
            : 'Feature coverage appears after the catalogue has been counted.'
        }
        toolbarExtra={
          <div className="ir-toolbar">
            <label>
              Search features
              <input
                type="search"
                aria-label="Search features"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Feature or data issue"
              />
            </label>
            <label>
              Area
              <select
                aria-label="Feature area"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
              >
                <option value="">All areas</option>
                {[...new Set(all.map((row) => row.question))].map((q) => (
                  <option key={q}>{q}</option>
                ))}
              </select>
            </label>
            <label>
              Data status
              <select
                aria-label="Data status"
                value={state}
                onChange={(e) => setState(e.target.value)}
              >
                <option value="">All statuses</option>
                <option value="recent">Recent data</option>
                <option value="quiet">No recent data</option>
                <option value="unknown">Not counted</option>
                <option value="attention">Needs attention</option>
              </select>
            </label>
            {[search, group, state].some(Boolean) ? (
              <button
                type="button"
                className="ir-link"
                onClick={() => {
                  setSearch('');
                  setGroup('');
                  setState('');
                }}
              >
                Clear filters
              </button>
            ) : null}
          </div>
        }
      />
    </section>
  );
}
