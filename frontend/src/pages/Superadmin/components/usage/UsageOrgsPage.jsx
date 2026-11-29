import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageHeader } from '../../../Drivers/Component';
import DataTable from '../../../../components/ui/DataTable';
import { useApi } from '../../../../hooks/useApi';
import { listOrgUsage } from '../../../../services/UsageAnalyticsService';
import { getUserRole } from '../../../../utils/session';
import { timeAgo } from '../../../../utils/formatters';
import { countText, filterOrgs, historyText, windowText } from './orgUsageRows';
import '../supportTickets/SupportTickets.css';

const COLUMNS = [
  { key: 'name', label: 'Organization', render: (row) => row.name || 'Unnamed organization' },
  { key: 'state', label: 'Usage history', render: (row) => historyText(row.state) },
  { key: 'window', label: 'Data window', render: (row) => windowText(row.window) },
  {
    key: 'screens',
    label: 'Screens used',
    align: 'right',
    render: (row) => countText(row.learned?.surfacesMeasured, row.state),
  },
  {
    key: 'userDays',
    label: 'User-days',
    align: 'right',
    render: (row) => countText(row.learned?.userDays, row.state),
  },
  {
    key: 'views',
    label: 'Page opens',
    align: 'right',
    render: (row) => countText(row.learned?.totalViews, row.state),
  },
  {
    key: 'updated',
    label: 'Updated',
    render: (row) => (row.computedAt ? timeAgo(row.computedAt) : '—'),
  },
];

/**
 * Superadmin › App usage: every organization with how much its team uses the
 * app, most-used first. Open one to see its screens (organizations, not
 * people: no per-person numbers anywhere).
 */
export default function UsageOrgsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const { data, loading, error, refetch } = useApi((signal) => listOrgUsage({ signal }), [], {
    scopeKey: 'superadmin-org-usage',
  });

  useEffect(() => {
    if (getUserRole() !== 'SUPER_ADMIN') navigate('/profile');
  }, [navigate]);

  const rows = filterOrgs(data || [], query);
  return (
    <div className="sat-page">
      <PageHeader
        showBreadcrumb={false}
        title="App usage"
        description="How much each organization’s team opens the app, from each organization’s own nightly profile. Open one to see which screens it uses."
      />
      <section className="sat-card">
        <div className="sat-toolbar">
          <label className="sat-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search organizations"
              placeholder="Search organizations"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>
        <DataTable
          columns={COLUMNS}
          rows={rows}
          rowKey={(row) => String(row.orgId)}
          loading={loading && !data}
          error={error}
          onRetry={refetch}
          showing={rows.length}
          total={(data || []).length}
          onRowClick={(row) => navigate(`/superadmin/organizations/${row.orgId}/usage`)}
          emptyTitle={query ? 'No organization matches' : 'No organizations yet'}
          emptyHint={
            query ? 'Try another name.' : 'Organizations appear here once they are created.'
          }
        />
      </section>
    </div>
  );
}
