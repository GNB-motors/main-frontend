import { useMemo } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { tollTrackLink } from './tollTrackLinks';
import OperationalTable from '../../components/operationalCharts/OperationalView';
import PlazaName from './PlazaName';
import { CLASS_LABEL, NOT_KNOWN, knownAmount } from './tollCrossingFacts';
import { inr } from './tollsView';

const GROUPS = ['bus', 'multiaxle', 'axle_4_6', 'axle_7_plus', 'car', 'lcv', 'hcm'];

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

function KnownAmount({ row }) {
  const amount = knownAmount(row);
  return (
    <>
      <span className={amount.unknown ? 'tolls-unknown' : undefined}>{amount.text}</span>
      {amount.partial && <span className="mhub-sub tolls-partial">Partial total</span>}
    </>
  );
}

export default function TollsTable({ tab, onOpen, trackRange, trackTruck, trackPreset, ...props }) {
  const columns = useMemo(() => {
    if (tab === 'tolls')
      return [
        {
          key: 'name',
          label: 'Toll plaza',
          sortable: true,
          render: (row) => (
            <>
              <PlazaName name={row.name} named={row.named} lat={row.lat} lng={row.lng} />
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
          render: (row) => <KnownAmount row={row} />,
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
                onOpen(row);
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
          render: (row) => (
            <PlazaName
              name={row.plaza}
              named={row.plazaNamed}
              lat={row.booth?.lat}
              lng={row.booth?.lng}
            />
          ),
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
              {row.direction !== 'UNKNOWN' && (
                <ArrowRight
                  size={13}
                  aria-hidden
                  className={row.direction === 'RETURN' ? 'tolls-return' : ''}
                />
              )}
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
              {Number.isFinite(row.amountInr) ? inr(row.amountInr) : NOT_KNOWN}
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
        ...GROUPS.map((group) => ({
          key: `rate_${group}`,
          label: CLASS_LABEL[group],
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
        render: (row) => <KnownAmount row={row} />,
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
  }, [tab, onOpen, trackRange, trackTruck, trackPreset]);
  return (
    <OperationalTable
      {...props}
      columns={columns}
      rowKey={(row) => row.id}
      defaultHidden={tab === 'plazas' ? ['rate_car', 'rate_lcv', 'rate_hcm'] : ['manualCharges']}
      columnPrefsKey={`tolls:${tab}:columns`}
      onRowClick={tab === 'crossings' ? onOpen : undefined}
    />
  );
}
