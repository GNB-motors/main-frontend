import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, MapPin } from 'lucide-react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { groupSum } from '@/components/operationalCharts/chartData';
import SegmentedChips from './SegmentedChips';
import EnterprisePagination from '../../../components/ui/EnterprisePagination';
import StatusChip from '../../../components/ui/StatusChip';
import ToneBadge from '../../../components/redesign/ToneBadge';
import { OwnerValueService } from '../../../services/OwnerValueService';
import { istDayString } from '../../../utils/dateUtils';
import { useApi } from '../../../hooks/useApi';
import { formatINR, formatKm, formatLitres } from '../../../utils/formatters';
import { MileageApi } from '../mileageApi';
import { humanDateTime } from '../mileageDates';
import {
  ODOMETER_SOURCE,
  REFUEL_CHIPS,
  addRefuelEstimates,
  drawerFromLiveRow,
  mapUnifiedRow,
} from '../refuelRows';
import { fillExplanation } from '../fillExplanations';
import InfoTip from './InfoTip';
import PumpNameDialog from './PumpNameDialog';
import { getUserRole } from '../../../utils/session';
import { canEditPlaces } from '../../PlaceHub/model/placeHubConfig';
import './PumpNameDialog.css';

const coordsText = (c) => `${c.lat.toFixed(3)}, ${c.lng.toFixed(3)}`;

function PumpCell({ row, onName }) {
  const name = row.location;

  return (
    <span className="mhub-pump-cell">
      <span
        className={name ? 'mhub-pump-name' : 'mhub-pump-unnamed'}
        title={row.coords ? `Coordinates: ${coordsText(row.coords)}` : undefined}
      >
        {name || 'Unknown pump'}
        {row.pumpNameSource === 'BILL' && (
          <span className="mhub-sub">
            From bill · {row.place ? 'saved pump unnamed' : 'place not saved'}
          </span>
        )}
      </span>
      {onName && (
        <button
          type="button"
          className={`mhub-pump-action${name ? ' mhub-pump-action--edit' : ''}`}
          onClick={() => onName(row)}
        >
          {row.place?.name && <MapPin size={13} aria-hidden="true" />}
          {row.place?.name ? 'View pump' : row.place ? 'Name pump' : 'Save pump'}
        </button>
      )}
    </span>
  );
}

const estimateLabel = 'Estimate from the Daily Digest diesel price for this fill';

function EstimatedFuelValue({ value, rate = false }) {
  return (
    <span className="num mhub-estimate-value" title={estimateLabel}>
      {formatINR(value, { decimals: 2 })}
      {rate && '/L'}
      <span className="mhub-sub">
        <ToneBadge tone="watch">Estimated</ToneBadge>
      </span>
    </span>
  );
}

const columns = (onOpen, onName, workspace) => [
  {
    key: 'truck',
    label: 'Truck',
    render: (r) => (
      <>
        {workspace ? (
          <button
            type="button"
            className="mhub-plate"
            aria-label={`Open fill for ${r.vehicleNo || 'truck'}`}
            onClick={() => onOpen?.(drawerFromLiveRow(r))}
          >
            {r.vehicleNo || '—'}
          </button>
        ) : (
          <span className="mhub-plate">{r.vehicleNo || '—'}</span>
        )}
        <span className="mhub-sub">{r.model || ' '}</span>
      </>
    ),
  },
  {
    key: 'when',
    label: 'When',
    render: (r) => (r.at ? <span className="num">{humanDateTime(r.at)}</span> : '—'),
  },
  {
    key: 'tank',
    label: 'Sensor',
    align: 'right',
    render: (r) =>
      r.result === 'GAUGE_JUMP' ? (
        <span className="mhub-dim">0 L</span>
      ) : r.sensorLitres != null ? (
        <span className="mhub-litres">{formatLitres(r.sensorLitres, { decimals: 0 })}</span>
      ) : (
        <span className="mhub-dim">—</span>
      ),
  },
  {
    key: 'bill',
    label: 'On bill',
    align: 'right',
    render: (r) =>
      r.slipLitres != null ? (
        <span className="mhub-litres">{formatLitres(r.slipLitres, { decimals: 0 })}</span>
      ) : (
        <span className="mhub-dim">no bill</span>
      ),
  },
  {
    key: 'result',
    label: 'Result',
    render: (r) => (
      <span className="mhub-cell">
        <StatusChip group="refuel" value={r.result} />
        {r.acceptedBy === 'AUTO' && <ToneBadge tone="info">Auto-accepted</ToneBadge>}
        {r.acceptedBy === 'PERSON' && <ToneBadge tone="info">Accepted</ToneBadge>}
        {r.channel === 'WHATSAPP' && <ToneBadge tone="info">WhatsApp</ToneBadge>}
        <InfoTip explanation={fillExplanation(r)} />
      </span>
    ),
  },
  { key: 'pump', label: 'Pump', render: (r) => <PumpCell row={r} onName={onName} /> },
  {
    key: 'rate',
    label: 'Rate',
    align: 'right',
    render: (r) =>
      r.rate?.value != null ? (
        <span
          className="num"
          title={r.rate.provenance === 'CALCULATED' ? 'Amount ÷ litres' : 'From bill'}
        >
          {formatINR(r.rate.value, { decimals: 2 })}
          {r.rate.provenance === 'CALCULATED' ? <span className="mhub-sub">calc</span> : null}
        </span>
      ) : r.estimate ? (
        <EstimatedFuelValue value={r.estimate.rate} rate />
      ) : (
        <span className="mhub-dim">—</span>
      ),
  },
  {
    key: 'amount',
    label: 'Amount',
    align: 'right',
    render: (r) =>
      r.estimate ? (
        <EstimatedFuelValue value={r.estimate.amount} />
      ) : (
        <span className="num">{formatINR(r.totalAmount)}</span>
      ),
  },
  {
    key: 'odometer',
    label: 'Odometer',
    align: 'right',
    render: (r) => {
      const src =
        r.odometerSource && r.odometerSource !== 'MANUAL' && r.odometerSource !== 'Typed in'
          ? ODOMETER_SOURCE[r.odometerSource]
          : null;
      return r.odometer != null ? (
        <span className="num">
          {formatKm(r.odometer)}
          {src ? <span className="mhub-sub">{src}</span> : null}
        </span>
      ) : (
        <span className="mhub-dim">—</span>
      );
    },
  },
  {
    key: 'open',
    label: '',
    render: (r) => (
      <button
        type="button"
        className="mhub-open"
        aria-label={`Open fill for ${r.vehicleNo || 'truck'}`}
        onClick={() => onOpen?.(drawerFromLiveRow(r))}
      >
        Open
      </button>
    ),
  },
];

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
  const nextKey = `${searchQuery}|${vehicleId || ''}|${range.manufacturers || range.manufacturer || ''}|${range.from}|${range.to}|${status}|${fuelType}`;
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
      range.manufacturers || range.manufacturer,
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
  const allColumns = columns(onOpenDrawer, canNamePumps ? setNaming : null, workspace);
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
        <label className="mhub-field">
          <span>Fuel</span>
          <select
            value={fuelType || ''}
            onChange={(event) => onWorkspaceFuelChange(event.target.value)}
          >
            <option value="">All fuels</option>
            <option value="DIESEL">Diesel</option>
          </select>
        </label>
      )}
      <div className="mhub-table-actions">
        <button
          type="button"
          className="pshell-btn"
          onClick={toggleSort}
          aria-label={newestFirst ? 'Newest first' : 'Oldest first'}
        >
          <ArrowUpDown size={15} aria-hidden />
          {newestFirst ? 'Newest first' : 'Oldest first'}
        </button>
      </div>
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
          <button type="button" className="pshell-btn" onClick={toggleSort}>
            <ArrowUpDown size={14} aria-hidden /> {newestFirst ? 'Newest first' : 'Oldest first'}
          </button>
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
