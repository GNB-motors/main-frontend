import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, LayoutGrid, RefreshCw, Search, Users, PanelLeft } from 'lucide-react';
import PageShell from '../../components/ui/PageShell.jsx';
import { Button } from '../../components/ui/button.jsx';
import EmptyState from '../../components/cluster/EmptyState';
import { getOrgUsageSummary } from '../../services/UsageAnalyticsService.js';
import { fullCatalog, surfacesOf } from './orgUsageCatalog.js';
import { formatCount as number, navLabels, visibleUsageRows } from './usageModel.js';
import UsageTrendPanel from './UsageTrendPanel.jsx';
import './UsageAnalytics.css';

const STATUS_COPY = {
  AT_OR_ABOVE_FLOOR: 'Frequently opened',
  BELOW_ORG_FLOOR: 'Less used',
  NEVER_OPENED: 'Not opened',
  NOT_MEASURED: 'Collecting history',
};

/**
 * Superadmin › App usage › one organization (/superadmin/organizations/:orgId/usage):
 * how many times that organization's team opens each screen. Organizations,
 * not people: counts are per screen and per role, never per person.
 */
export default function UsageAnalyticsPage() {
  const { orgId } = useParams();
  const catalog = React.useMemo(() => fullCatalog(), []);
  const surfaces = React.useMemo(() => surfacesOf(catalog), [catalog]);
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [revision, setRevision] = React.useState(0);
  const [query, setQuery] = React.useState('');
  const [disposition, setDisposition] = React.useState('');
  const [sort, setSort] = React.useState('views');
  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    getOrgUsageSummary({ orgId, surfaces, signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(err?.userMessage || err?.message || 'Could not load app usage.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [orgId, surfaces, revision]);

  const labels = React.useMemo(() => navLabels(catalog), [catalog]);
  const rows = visibleUsageRows(data?.surfaces || [], labels, { query, disposition, sort });
  const lessUsed = (data?.surfaces || []).filter(
    (row) => row.disposition === 'BELOW_ORG_FLOOR' || row.disposition === 'NEVER_OPENED',
  ).length;
  const activeScreens = (data?.surfaces || []).filter((row) => row.evidence?.views > 0).length;
  const refresh = () => setRevision((value) => value + 1);

  return (
    <PageShell
      title="App usage"
      subtitle={
        data?.org?.name
          ? `${data.org.name} · how many times this organization’s team opens each screen.`
          : 'How many times this organization’s team opens each screen.'
      }
      freshnessAt={data?.computedAt}
      leading={
        <Link to="/superadmin/usage" className="usage-back" aria-label="All organizations">
          <ArrowLeft size={16} aria-hidden="true" />
        </Link>
      }
      className="usage-page"
      actions={
        <Button size="sm" variant="secondary" onClick={refresh} disabled={loading}>
          <RefreshCw size={14} aria-hidden="true" className={loading ? 'animate-spin' : ''} />
          {loading ? 'Refreshing…' : 'Refresh'}
        </Button>
      }
    >
      <p className="usage-scope">
        Organization-wide · Updated nightly at 2:13 AM IST
        {data?.window?.to ? ` · Data through ${data.window.to}` : ''}. Today’s activity appears
        after the next rollup.
      </p>
      {error && (
        <div className="usage-error" role="alert">
          {error}
          <Button size="sm" variant="ghost" onClick={refresh}>
            Retry
          </Button>
        </div>
      )}
      {!data && loading && (
        <div role="status" className="usage-loading">
          Loading app usage…
        </div>
      )}
      {data && (
        <>
          <div className="usage-stats">
            {[
              { label: 'Page opens', value: data.learned?.totalViews, Icon: Activity },
              { label: 'Active screens', value: activeScreens, Icon: LayoutGrid },
              { label: 'User-days', value: data.learned?.userDays, Icon: Users },
              { label: 'Less-used screens', value: lessUsed, Icon: PanelLeft },
            ].map(({ label, value, Icon }) => (
              <div className="usage-stat" key={label}>
                <span className="usage-stat-icon">
                  {React.createElement(Icon, { size: 19, 'aria-hidden': true })}
                </span>
                <div>
                  <span>{label}</span>
                  <strong>{number(value)}</strong>
                </div>
              </div>
            ))}
          </div>
          <div className="usage-explanation">
            <strong>
              {data.state === 'LEARNED'
                ? 'Compared with this organization’s own usage'
                : 'Collecting history'}
            </strong>
            <p>
              {data.state === 'LEARNED'
                ? `${number(lessUsed)} screens are opened less than this organization’s median of ${number(data.learned?.engagementFloor)} opens, or not at all. They stay in its menu.`
                : 'Less-used screens are flagged once there is enough history across multiple screens and completed days to compare usage.'}
            </p>
            <small>
              A user-day counts one person once per day across all screens. Navigation transitions
              count moves between screens; they do not indicate completed work.
            </small>
          </div>
          <UsageTrendPanel daily={data.daily} windowTo={data.window?.to} />
          <section
            className="usage-panel"
            aria-labelledby="usage-screens-title"
            aria-busy={loading}
          >
            <header className="usage-panel-head">
              <div>
                <h2 id="usage-screens-title">Screen activity</h2>
                <p>
                  {data.window?.from && data.window?.to
                    ? `${data.window.from} – ${data.window.to} · All recorded history`
                    : 'All recorded history'}
                </p>
              </div>
              <span className="usage-count">{rows.length} screens</span>
            </header>
            <div className="usage-toolbar">
              <label className="usage-search">
                <Search size={16} aria-hidden="true" />
                <input
                  aria-label="Search screens"
                  placeholder="Search screens"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <select
                aria-label="Usage category"
                value={disposition}
                onChange={(event) => setDisposition(event.target.value)}
              >
                <option value="">All usage categories</option>
                {Object.entries(STATUS_COPY).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sort screens"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="views">Most opened</option>
                <option value="recent">Recently opened</option>
                <option value="name">Screen name</option>
              </select>
            </div>
            {rows.length ? (
              <div className="usage-table-scroll">
                <table>
                  <caption className="sr-only">Usage by screen over all recorded history</caption>
                  <thead>
                    <tr>
                      <th scope="col">Screen</th>
                      <th scope="col">Page opens</th>
                      <th scope="col">Active days</th>
                      <th scope="col">Transitions</th>
                      <th scope="col">Usage</th>
                      <th scope="col">Menu location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.surfaceKey}>
                        <th scope="row">
                          {row.label}
                          <small>{row.surfaceKey}</small>
                          <details className="usage-row-detail">
                            <summary>View breakdown</summary>
                            <p>
                              {row.evidence.lastViewedAt
                                ? `Last opened ${new Date(row.evidence.lastViewedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}`
                                : 'No recorded opens'}
                            </p>
                            {Object.entries(row.evidence.viewsByRole || {}).map(([role, count]) => (
                              <p key={role}>
                                {role.replaceAll('_', ' ')}: {number(count)} opens
                              </p>
                            ))}
                          </details>
                        </th>
                        <td>{number(row.evidence.views)}</td>
                        <td>{number(row.evidence.activeDays)}</td>
                        <td>{number(row.evidence.followOn)}</td>
                        <td>
                          <span className={`usage-badge usage-badge--${row.disposition}`}>
                            {STATUS_COPY[row.disposition] || 'Collecting history'}
                          </span>
                        </td>
                        <td>{row.canOpen ? 'Main menu' : 'Not in the menu'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title={query || disposition ? 'No matching screens' : 'No screen history yet'}
                hint={
                  query || disposition
                    ? 'Try another search or clear the filters.'
                    : 'As this organization’s team opens screens, their activity appears after the nightly rollup.'
                }
                action={
                  query || disposition ? (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setQuery('');
                        setDisposition('');
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : null
                }
              />
            )}
            <footer className="usage-footer">
              Counts are aggregated across the organization. No individual activity profiles are
              shown.
            </footer>
          </section>
        </>
      )}
    </PageShell>
  );
}
