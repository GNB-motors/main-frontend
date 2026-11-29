import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsSectionHead from '../shared/OpsSectionHead';
import OpsScopePill from '../shared/OpsScopePill';
import OpsNote from '../shared/OpsNote';
import CostFilters from './CostFilters';
import CostStats from './CostStats';
import CostSummaryCard from './CostSummaryCard';
import CostListCard from './CostListCard';
import { filterParams, monthRange } from './costsModel';
import '../shared/tripOps.css';
import './tripCosts.css';

/**
 * Costs (handoff doc §3.5, decisions A7 and D5): fleet-wide spend by truck,
 * month and cost head. A trip's own costs and P&L stay on Trip details; Khata
 * Ledger reads the same Expense rows per party and driver.
 */
export default function TripCostsPage() {
  const [filters, setFilters] = useState(() => ({ ...monthRange(), vehicleId: '', tag: '' }));
  const [groupBy, setGroupBy] = useState('vehicle');
  const params = filterParams(filters);
  const paramsKey = JSON.stringify(params);

  // The stat cards read the truck grouping; the summary card shares that read
  // while it is grouped by truck (same dedupe key), so one request serves both.
  const statsRead = useApi(
    (signal) => TripOpsService.costSummary({ ...params, groupBy: 'vehicle' }, signal),
    [paramsKey],
    {
      scopeKey: `cost-summary:vehicle:${paramsKey}`,
      dedupeKey: `cost-summary:vehicle:${paramsKey}`,
    },
  );
  const summaryRead = useApi(
    (signal) => TripOpsService.costSummary({ ...params, groupBy }, signal),
    [paramsKey, groupBy],
    {
      scopeKey: `cost-summary:${groupBy}:${paramsKey}`,
      dedupeKey: `cost-summary:${groupBy}:${paramsKey}`,
    },
  );

  return (
    <div className="tops-page">
      <OpsSectionHead
        title="Costs"
        pill={<OpsScopePill />}
        subtitle="Spend by trip, truck, cost head and month. A trip’s own costs and P&L are on its page."
      />
      <CostFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters({ ...monthRange(), vehicleId: '', tag: '' })}
      />
      <CostStats summary={statsRead.data} loading={statsRead.loading} error={statsRead.error} />
      <CostSummaryCard
        groupBy={groupBy}
        onGroupBy={setGroupBy}
        summary={summaryRead.data}
        loading={summaryRead.loading}
        error={summaryRead.error}
        onRetry={summaryRead.refetch}
      />
      <CostListCard key={paramsKey} params={params} />
      <OpsNote>
        <p className="tcx-khata-note">
          <Link className="tops-link" to="/khata-ledger">
            Khata Ledger
          </Link>{' '}
          shows the same money per party and driver — who owes whom. A cost added on a trip shows in
          both places.
        </p>
      </OpsNote>
    </div>
  );
}
