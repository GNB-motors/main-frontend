import React, { useEffect, useMemo, useState } from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { groupSum } from '@/components/operationalCharts/chartData';
import SegmentedChips from './SegmentedChips';
import EnterprisePagination from '../../../components/ui/EnterprisePagination';
import { OwnerValueService } from '../../../services/OwnerValueService';
import { istDayString } from '../../../utils/dateUtils';
import { useApi } from '../../../hooks/useApi';
import { MileageApi } from '../mileageApi';
import { REFUEL_CHIPS, addRefuelEstimates, mapUnifiedRow } from '../refuelRows';
import { fillColumns } from './fillColumns';
import FillFilterMenu from './FillFilterMenu';
import PumpNameDialog from './PumpNameDialog';
import { getUserRole } from '../../../utils/session';
import { canEditPlaces } from '../../PlaceHub/model/placeHubConfig';
import './PumpNameDialog.css';

/** GET /api/fuel-logs/unified — every fill in the hub's dates, bill and tank side by side. */
export default function LiveRefuelTab({
  range,
  searchQuery = '',
  fuelType = null,
  vehicleId = null,
  onOpenDrawer,
  onMeta = null,
  onQuery = null,
  refreshKey = 0,
  showPriceEstimates = false,
  priceBranchId = null,
  workspaceControls,
  embedded = false,
  toolbarTarget = null,
  workspaceStatus,
  onWorkspaceStatusChange,
  onWorkspaceFuelChange,
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [newestFirst, setNewestFirst] = useState(true);
  const [localStatus, setLocalStatus] = useState('all');
  const status = REFUEL_CHIPS.some(({ key }) => key === workspaceStatus)
    ? workspaceStatus
    : localStatus;
  const workspace = embedded || Boolean(workspaceControls);
  const [naming, setNaming] = useState(null);
  const [nameNotice, setNameNotice] = useState('');
  const canNamePumps = canEditPlaces(getUserRole());

  // A new search, vehicle or range is a new result set: back to page 1 in the same render.
  const nextKey = `${searchQuery}|${vehicleId || ''}|${range.manufacturer || ''}|${range.from}|${range.to}|${status}|${fuelType}`;
  const [queryKey, setQueryKey] = useState(nextKey);
  if (queryKey !== nextKey) {
    setQueryKey(nextKey);
    setPage(1);
  }

  // Everything but the page: what an export of this view asks for.
  const query = useMemo(
    () => ({
      search: searchQuery || undefined,
      fuelType: fuelType || undefined,
      vehicleId: vehicleId || undefined,
      status: status !== 'all' ? status : undefined,
      // desc is the API default; only the non-default goes on the wire.
      sort: newestFirst ? undefined : 'asc',
    }),
    [searchQuery, fuelType, vehicleId, status, newestFirst],
  );
  useEffect(() => {
    onQuery?.(query);
  }, [query, onQuery]);

  const { data, loading, error, refetch } = useApi(
    (signal) => MileageApi.unifiedFeed(range, { page, limit: pageSize, ...query }, signal),
    [
      range.manufacturer,
      range.from,
      range.to,
      page,
      pageSize,
      searchQuery,
      fuelType,
      vehicleId,
      status,
      newestFirst,
      refreshKey,
    ],
    { scopeKey: workspace ? nextKey : null },
  );

  const fillRows = (data?.data || []).map(mapUnifiedRow);
  const today = istDayString(new Date());
  const wantsEstimates =
    showPriceEstimates &&
    fillRows.some(
      (row) => row.result === 'BILL_MISSING' && row.at && istDayString(new Date(row.at)) === today,
    );
  const { data: todayRefuels } = useApi(
    (signal) => OwnerValueService.getRefuellingToday(signal),
    [today, priceBranchId, refreshKey],
    {
      enabled: wantsEstimates,
      scopeKey: JSON.stringify([today, priceBranchId, refreshKey]),
      dedupeKey: `mileage-refuel-prices:${today}`,
    },
  );
  const rows = wantsEstimates ? addRefuelEstimates(fillRows, todayRefuels?.fills) : fillRows;
  const meta = data?.meta || null;

  // Rate and amount come off the bill. With no bill on this page there is
  // nothing to show in them, so the columns go away rather than fill with dashes.
  const anyBill = rows.some((r) => r.rate?.value != null || r.totalAmount != null);
  const allColumns = fillColumns(onOpenDrawer, canNamePumps ? setNaming : null, workspace);
  const visibleColumns = workspace
    ? ['truck', 'when', 'pump', 'bill', 'tank', 'result', 'rate', 'amount', 'odometer'].map(
        (key) => {
          const column = allColumns.find((entry) => entry.key === key);
          return key === 'tank' ? { ...column, label: 'In tank' } : column;
        },
      )
    : allColumns.filter((c) => anyBill || (c.key !== 'rate' && c.key !== 'amount'));

  useEffect(() => {
    onMeta?.(meta);
  }, [meta, onMeta]);

  const counts = meta
    ? {
        verified: meta.verified || 0,
        flagged: meta.flagged || 0,
        unverified: meta.unverified || 0,
        slipOnly: meta.slipOnly || 0,
        sensorGlitch: meta.sensorGlitch || 0,
        unassessed: meta.unassessed || 0,
      }
    : null;

  // Two states only: every click on the When header turns the order round.
  const toggleSort = () => {
    setNewestFirst(!newestFirst);
    setPage(1);
  };
  const workspaceToolbar = workspace && (
    <>
      {workspaceControls}
      {onWorkspaceStatusChange && (
        <label className="mhub-field">
          <span>Result</span>
          <select value={status} onChange={(event) => onWorkspaceStatusChange(event.target.value)}>
            {REFUEL_CHIPS.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
                {counts ? ` (${option.count(counts)})` : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      {onWorkspaceFuelChange && (
        <FillFilterMenu fuelType={fuelType} onFuelChange={onWorkspaceFuelChange} />
      )}
    </>
  );

  return (
    <div className={workspace ? 'mhub mhub-workspace-fills' : 'mhub'}>
      {!workspace && (
        <div className="mhub-status-row">
          <SegmentedChips
            ariaLabel="Filter fills by status"
            options={REFUEL_CHIPS.map((c) => ({
              key: c.key,
              label: c.label,
              count: counts ? c.count(counts) : null,
            }))}
            value={status}
            onChange={(key) => {
              setLocalStatus(key);
              setPage(1);
            }}
          />
        </div>
      )}
      {nameNotice && (
        <p className="mhub-pump-notice" role="status">
          {nameNotice}
        </p>
      )}
      <OperationalTable
        toolbarTarget={toolbarTarget}
        viewToolbar={workspaceToolbar}
        pagedChart
        charts={() => [
          {
            title: 'Billed fill spend by truck',
            unit: '₹',
            note: 'Bill amounts on the current page of matching fills.',
            points: groupSum(
              rows,
              (row) => row.vehicleNo,
              (row) => row.totalAmount,
            ),
          },
        ]}
        columns={visibleColumns}
        defaultHidden={workspace ? ['rate', 'amount', 'odometer'] : undefined}
        columnPrefsKey={workspace ? 'mileage-fill-records' : null}
        rows={rows}
        rowKey={(r) => r.id}
        sortBy="at"
        sortOrder={newestFirst ? 'desc' : 'asc'}
        onSort={toggleSort}
        loading={loading && !data}
        error={error ? 'Couldn’t load the fills.' : null}
        onRetry={refetch}
        showing={rows.length}
        total={meta?.total ?? rows.length}
        emptyTitle="No fills in these dates"
        emptyHint="Pick a wider date range."
        pagination={
          <EnterprisePagination
            page={page}
            totalPages={meta?.totalPages || 1}
            totalItems={meta?.total ?? 0}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        }
      />
      {naming && (
        <PumpNameDialog
          row={naming}
          onClose={() => setNaming(null)}
          onSaved={(place) => {
            setNameNotice(`Saved pump: ${place.name}`);
            setNaming(null);
            refetch();
          }}
        />
      )}
    </div>
  );
}
