import { useMemo } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { tollTrackLink } from './tollTrackLinks';
import OperationalTable from '../../components/operationalCharts/OperationalView';
import { inr } from './tollsView';

const GROUPS = [
  ['bus', 'Bus / 2 axle'],
  ['multiaxle', '3 axle'],
  ['axle_4_6', '4–6 axle'],
  ['axle_7_plus', '7+ axle'],
  ['car', 'Car'],
  ['lcv', 'LCV'],
  ['hcm', 'Heavy construction'],
];
const NO_TARIFF = 'No published tariff for this vehicle class';
const REASONS = {
  NO_PUBLISHED_RATE: NO_TARIFF,
  NO_RATE_ON_FILE: NO_TARIFF,
  RETURN_HISTORY_PENDING: 'Previous crossings are still being checked for the return fare',
  VEHICLE_GROUP_UNKNOWN: 'The truck toll class is not yet known',
  NO_TOLL_CLASS_ON_VEHICLE: 'The truck toll class is not yet known',
  RATE_CONFLICT: 'Published tariffs disagree for this plaza',
};

function Status({ value }) {
  return <span className={`tolls-status tolls-status--${value.toLowerCase()}`}>{value}</span>;
}

function CrossedAt({ at }) {
  if (!at || !Number.isFinite(new Date(at).getTime())) return '—';
  const date = new Date(at);
  return (
    <>
      <span>
        {date.toLocaleDateString('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}
      </span>
      <span className="mhub-sub tolls-inline">
        {date.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </span>
    </>
  );
}

function CrossingDetail({ row }) {
  const method =
    {
      ROAD_EDGE: 'Road-matched trip path',
      PLACE_ENGINE: 'Trip stop at the plaza',
      GPS_PROXIMITY: 'GPS near the plaza',
      MANUAL: 'Manually recorded crossing',
    }[row.matchMethod] || 'Recorded toll crossing';
  return (
    <div className="tolls-detail">
      <div>
        <span>Driver</span>
        <strong>{row.driver}</strong>
      </div>
      <div>
        <span>Crossing evidence</span>
        <strong>{method}</strong>
      </div>
      <div>
        <span>{row.status === 'Unpriced' ? 'Amount unavailable' : 'Ledger treatment'}</span>
        <strong>
          {row.reconciled
            ? 'The accepted bill replaces this crossing estimate in the ledger'
            : row.status === 'Unpriced'
              ? REASONS[row.unknownReason] || 'The amount for this crossing is not yet known'
              : 'Crossing estimate awaiting reconciliation'}
        </strong>
      </div>
    </div>
  );
}

export default function TollsTable({
  tab,
  onToggle,
  trackRange,
  trackTruck,
  trackPreset,
  ...props
}) {
  const columns = useMemo(() => {
    if (tab === 'tolls')
      return [
        {
          key: 'name',
          label: 'Toll plaza',
          sortable: true,
          render: (row) => (
            <>
              <span className="tolls-primary">{row.name}</span>
              <div className="mhub-sub">
                {[row.nhNo ? `NH ${row.nhNo}` : null, row.state].filter(Boolean).join(' · ') ||
                  'Location not verified'}
              </div>
            </>
          ),
        },
        { key: 'crossings', label: 'Crossings', sortable: true, align: 'right' },
        { key: 'trucks', label: 'Trucks', sortable: true, align: 'right' },
        { key: 'trips', label: 'Trips', sortable: true, align: 'right' },
        {
          key: 'knownInr',
          label: 'Known toll amount',
          sortable: true,
          align: 'right',
          render: (row) => (
            <>
              {row.charges ? inr(row.knownInr) : '—'}
              {row.unknownPasses > 0 && (
                <span className="mhub-sub tolls-partial">Partial total</span>
              )}
            </>
          ),
        },
        {
          key: 'unknownPasses',
          label: 'Unpriced',
          sortable: true,
          align: 'right',
          render: (row) =>
            row.unknownPasses ? <span className="tolls-unknown">{row.unknownPasses}</span> : '—',
        },
        {
          key: 'lastCrossedAt',
          label: 'Last crossing · IST',
          sortable: true,
          render: (row) => <CrossedAt at={row.lastCrossedAt} />,
        },
        {
          key: 'track',
          label: 'Track',
          render: (row) => {
            const to = tollTrackLink(row, trackRange, trackTruck, trackPreset);
            return to ? (
              <Link className="tolls-track-link" aria-label={`Open ${row.name} in Track`} to={to}>
                Open in Track <ArrowUpRight size={13} aria-hidden />
              </Link>
            ) : (
              <span className="mhub-sub">Location unavailable</span>
            );
          },
        },
      ];
    if (tab === 'crossings')
      return [
        {
          key: 'truck',
          label: 'Truck',
          sortable: true,
          render: (row) => (
            <button
              type="button"
              className="mhub-plate"
              aria-label={`Crossing details for ${row.truck} at ${row.plaza}`}
              onClick={(event) => {
                event.stopPropagation();
                onToggle(row);
              }}
            >
              {row.truck}
            </button>
          ),
        },
        {
          key: 'plaza',
          label: 'Toll plaza',
          sortable: true,
          render: (row) => <span className="tolls-primary">{row.plaza}</span>,
        },
        {
          key: 'crossedAt',
          label: 'Crossed at · IST',
          sortable: true,
          render: (row) => <CrossedAt at={row.crossedAt} />,
        },
        {
          key: 'directionText',
          label: 'Direction',
          sortable: true,
          render: (row) => (
            <span className="tolls-direction">
              <ArrowRight
                size={13}
                aria-hidden
                className={row.direction === 'RETURN' ? 'tolls-return' : ''}
              />
              {row.directionText}
            </span>
          ),
        },
        {
          key: 'amountInr',
          label: 'Crossing estimate',
          align: 'right',
          sortable: true,
          render: (row) => (
            <span className={row.amountInr == null ? 'tolls-unknown' : 'num'}>
              {Number.isFinite(row.amountInr) ? inr(row.amountInr) : 'Unknown'}
            </span>
          ),
        },
        {
          key: 'status',
          label: 'Status',
          sortable: true,
          render: (row) => <Status value={row.status} />,
        },
      ];
    if (tab === 'plazas')
      return [
        {
          key: 'name',
          label: 'Plaza',
          sortable: true,
          render: (row) => (
            <>
              <span className="tolls-primary">{row.name}</span>
              <div className="mhub-sub">{row.sourceKey}</div>
            </>
          ),
        },
        { key: 'state', label: 'State', sortable: true },
        ...GROUPS.map(([group, label]) => ({
          key: `rate_${group}`,
          label,
          align: 'right',
          sortable: true,
          render: (row) =>
            Number.isFinite(row[`rate_${group}`]) ? inr(row[`rate_${group}`]) : '—',
        })),
      ];
    return [
      {
        key: 'name',
        label: tab === 'report' ? 'Truck' : 'Driver',
        sortable: true,
        render: (row) => (
          <span className={tab === 'report' ? 'mhub-plate' : 'tolls-primary'}>{row.name}</span>
        ),
      },
      ...(tab === 'ranking'
        ? [{ key: 'trips', label: 'Trips', align: 'right', sortable: true }]
        : []),
      { key: 'charges', label: 'Charges', align: 'right', sortable: true },
      {
        key: 'knownInr',
        label: 'Known toll amount',
        align: 'right',
        sortable: true,
        render: (row) => (
          <>
            {inr(row.knownInr)}
            {row.unknownPasses > 0 && <span className="mhub-sub tolls-partial">Partial total</span>}
          </>
        ),
      },
      { key: 'unreconciledEstimates', label: 'Estimates', align: 'right', sortable: true },
      { key: 'acceptedBills', label: 'Accepted bills', align: 'right', sortable: true },
      {
        key: 'unknownPasses',
        label: 'Unpriced',
        align: 'right',
        sortable: true,
        render: (row) =>
          row.unknownPasses ? <span className="tolls-unknown">{row.unknownPasses}</span> : '—',
      },
      { key: 'manualCharges', label: 'Manual charges', align: 'right', sortable: true },
    ];
  }, [tab, onToggle, trackRange, trackTruck, trackPreset]);
  return (
    <OperationalTable
      {...props}
      columns={columns}
      rowKey={(row) => row.id}
      defaultHidden={tab === 'plazas' ? ['rate_car', 'rate_lcv', 'rate_hcm'] : ['manualCharges']}
      columnPrefsKey={`tolls:${tab}:columns`}
      onRowClick={tab === 'crossings' ? onToggle : undefined}
      renderExpanded={tab === 'crossings' ? (row) => <CrossingDetail row={row} /> : undefined}
    />
  );
}
