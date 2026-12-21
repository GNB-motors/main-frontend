import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { IndianRupee, MapPin, Timer, Truck } from 'lucide-react';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { idleTrend } from '@/components/operationalCharts/chartData';
import { idleCellKey } from '../PlaceHub/model/idleSpots';
import CellHint from '@/components/ui/CellHint';
import { inr, num } from '@/utils/formatMoney';
import { formatIst } from '@/utils/redesign/format';
import ReportFrame, {
  ReportDateRange,
  ReportFooter,
  ReportKpis,
  ReportSearch,
  ReportSelect,
} from '../Reports/reports/ReportFrame';
import { VehiclePicker } from '../Reports/reports/ReportEntityPicker';
import { presetRange, rangeLabel } from '../Mileage/mileageDates';
import { coordsLabel, hoursLabel } from '../PlaceHub/model/placeLabels';
import useIdlingData from './useIdlingData.js';
import './Idling.css';

const PAGE_SIZE = 25;

const DURATION_OPTIONS = [
  { value: 'all', label: 'Any idle time' },
  { value: '0.5', label: '≥ 30 min' },
  { value: '2', label: '≥ 2 h' },
  { value: '8', label: '≥ 8 h' },
];

/** The spot's display name: a known zone, else a plain "unnamed area". */
function spotName(spot) {
  return spot.zoneNames?.[0] || 'Unnamed area';
}

function matchesSearch(spot, q) {
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return (
    spotName(spot).toLowerCase().includes(needle) ||
    coordsLabel(spot.lat, spot.lng).toLowerCase().includes(needle) ||
    (spot.trucks || []).some((t) => t.toLowerCase().includes(needle))
  );
}

const SORTERS = {
  location: (a, b) => spotName(a).localeCompare(spotName(b)),
  hours: (a, b) => a.hours - b.hours,
  events: (a, b) => a.events - b.events,
  trucks: (a, b) => a.trucks.length - b.trucks.length,
  excessRupees: (a, b) => a.excessRupees - b.excessRupees || a.rupees - b.rupees,
  lastAt: (a, b) => new Date(a.lastAt || 0) - new Date(b.lastAt || 0),
};

export default function IdlingPage() {
  useFullPageLayout();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const fallback = presetRange('7DAYS');
  const dates = searchParams.get('dates') || '';
  const paramFrom = searchParams.get('from') || '';
  const paramTo = searchParams.get('to') || '';
  const hasRange = Boolean(dates || paramFrom || paramTo);
  const from = hasRange ? paramFrom : fallback.from;
  const to = hasRange ? paramTo : fallback.to;
  const vehicle = searchParams.get('vehicle') || '';
  const q = searchParams.get('q') || '';
  const dur = searchParams.get('dur') || 'all';

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('excessRupees');
  const [sortOrder, setSortOrder] = useState('desc');

  const { history, spots, totals, loading, error, truncated, reload } = useIdlingData({
    from,
    to,
    vehicle,
  });

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next);
    setPage(1);
  };

  const visibleSpots = useMemo(() => {
    const minHours = dur === 'all' ? 0 : Number(dur) || 0;
    const filtered = spots.filter((s) => s.hours >= minHours && matchesSearch(s, q));
    const sorter = SORTERS[sortBy] || SORTERS.excessRupees;
    const dir = sortOrder === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => sorter(a, b) * dir);
  }, [spots, dur, q, sortBy, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(visibleSpots.length / PAGE_SIZE));
  const pageRows = visibleSpots.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const onSort = (key, order) => {
    setSortBy(order ? key : 'excessRupees');
    setSortOrder(order || 'desc');
  };

  const openSpot = (spot) => {
    const query = new URLSearchParams();
    if (hasRange) {
      if (dates) query.set('dates', dates);
      if (from) query.set('from', from);
      if (to) query.set('to', to);
    }
    if (vehicle) query.set('vehicle', vehicle);
    const suffix = query.toString();
    navigate(`/idling/spot/${encodeURIComponent(spot.id)}${suffix ? `?${suffix}` : ''}`);
  };

  const columns = [
    {
      key: 'location',
      label: 'Location',
      sortable: true,
      render: (s) => (
        <div className="idle-cell-location">
          <strong>{spotName(s)}</strong>
          <span>{coordsLabel(s.lat, s.lng)}</span>
        </div>
      ),
    },
    {
      key: 'hours',
      label: 'Excess idle time',
      sortable: true,
      align: 'right',
      render: (s) => hoursLabel(s.hours),
    },
    {
      key: 'events',
      label: 'Occurrences',
      sortable: true,
      align: 'right',
      render: (s) => num(s.events),
    },
    {
      key: 'trucks',
      label: 'Vehicles',
      sortable: true,
      align: 'right',
      render: (s) =>
        s.trucks.length ? (
          <CellHint
            label={`Vehicles (${s.trucks.length})`}
            details={s.trucks}
            ariaLabel={`${s.trucks.length} vehicles: ${s.trucks.join(', ')}`}
          >
            {s.trucks.length === 1 ? s.trucks[0] : `${s.trucks[0]} +${s.trucks.length - 1}`}
          </CellHint>
        ) : (
          '—'
        ),
    },
    {
      key: 'excessRupees',
      label: 'Excess waste',
      sortable: true,
      align: 'right',
      render: (s) => (
        <div className="idle-cell-excess">
          <strong>{s.excessRupees != null ? inr(s.excessRupees) : 'Unpriced'}</strong>
          <span>
            {s.partial
              ? `${hoursLabel(s.unpricedHours)} unpriced`
              : s.excessShare == null
                ? 'Cost unknown'
                : `${Math.round(s.excessShare * 100)}% excess`}
          </span>
        </div>
      ),
    },
    {
      key: 'lastAt',
      label: 'Last idle',
      sortable: true,
      align: 'right',
      render: (s) => (s.lastAt ? formatIst(s.lastAt) : '—'),
    },
  ];

  const kpis = [
    {
      key: 'time',
      label: 'Excess idle time',
      value: hoursLabel(totals.hours),
      icon: Timer,
      tone: 'blue',
      hint: 'Confirmed engine-on excess idling across the complete selected period',
    },
    {
      key: 'waste',
      label: 'Estimated idle cost',
      value: totals.excessRupees != null ? inr(totals.excessRupees) : 'Unpriced',
      icon: IndianRupee,
      tone: 'red',
      hint: totals.partial
        ? 'Partial total: some confirmed idle hours remain unpriced'
        : 'Cost for the confirmed excess idling in this period',
    },
    {
      key: 'spots',
      label: 'Idling spots',
      value: num(totals.spots),
      icon: MapPin,
      tone: 'violet',
      hint: 'Distinct locations (~250 m) where trucks idled',
    },
    {
      key: 'trucks',
      label: 'Trucks idling',
      value: num(totals.trucks),
      icon: Truck,
      tone: 'teal',
      hint: 'Vehicles with at least one idle in this period',
    },
  ];

  const activeFilters = (vehicle ? 1 : 0) + (q ? 1 : 0) + (dur !== 'all' ? 1 : 0);

  return (
    <ReportFrame
      className="idle-report"
      layout="inline"
      title="Idling"
      subtitle={`Where your fleet idles · ${rangeLabel({ from, to })}`}
      filters={
        <>
          <ReportDateRange
            from={from}
            to={to}
            dates={dates}
            onChange={(r) => updateParams({ from: r.from, to: r.to, dates: r.dates })}
          />
          <VehiclePicker
            value={vehicle || 'all'}
            valueLabel={vehicle}
            onChange={(_id, row) => updateParams({ vehicle: row?.label || '' })}
          />
          <ReportSelect
            label="Min idle time"
            value={dur}
            onChange={(value) => updateParams({ dur: value === 'all' ? '' : value })}
            options={DURATION_OPTIONS}
            width={150}
          />
          <ReportSearch
            value={q}
            onChange={(value) => updateParams({ q: value })}
            placeholder="Search place or vehicle"
          />
        </>
      }
      notice={
        totals.liveCount || truncated ? (
          <div className="idle-notice-row">
            {totals.liveCount ? (
              <a href="/live-tracking" className="idle-live-strip">
                <span className="idle-live-dot" aria-hidden="true" />
                {totals.liveCount} {totals.liveCount === 1 ? 'truck' : 'trucks'} idling right now →
              </a>
            ) : null}
            {truncated ? (
              <span className="idle-trunc">
                Showing the most recent idles only — narrow the dates or pick a vehicle to see the
                rest.
              </span>
            ) : null}
          </div>
        ) : null
      }
      kpis={kpis}
    >
      {!loading && !error ? (
        <div className="idle-cost-coverage" role="status">
          <p>
            Cost covers {hoursLabel(Math.max(0, (totals.hours || 0) - (totals.unpricedHours || 0)))}{' '}
            of {hoursLabel(totals.hours)} confirmed idling · {hoursLabel(totals.unpricedHours || 0)}{' '}
            unpriced
            {totals.partial ? ' · Cost is a partial total.' : ''}
          </p>
          {totals.ignitionHours > 0 ? (
            <p>
              Key on: {hoursLabel(totals.ignitionHours)} · Potential cost:{' '}
              {totals.potentialRupees == null ? 'unavailable' : inr(totals.potentialRupees)}. Engine
              running is unconfirmed; shown separately from idle cost.
              {totals.unpricedIgnitionHours > 0
                ? ` ${hoursLabel(totals.unpricedIgnitionHours)} of key-on time remain unpriced.`
                : ''}
            </p>
          ) : null}
          {totals.unverifiedHours > 0 ? (
            <p>
              Unverified stop time: {hoursLabel(totals.unverifiedHours)}. No fuel cost calculated.
            </p>
          ) : null}
        </div>
      ) : null}
      <OperationalTable
        tableFooter={
          <ReportFooter
            summary={`${visibleSpots.length} ${visibleSpots.length === 1 ? 'spot' : 'spots'}`}
            page={page}
            totalPages={totalPages}
            onPage={setPage}
          />
        }
        charts={() => {
          const shownIds = new Set(visibleSpots.map((spot) => spot.id));
          const events = history.filter((event) => shownIds.has(idleCellKey(event.lat, event.lng)));
          return [
            idleTrend(events, truncated ? 'Based on the most recent loaded stops. ' : ''),
            {
              title: 'Idle hours by location',
              unit: 'h',
              points: visibleSpots.map((spot) => ({
                id: spot.id,
                label: `${spotName(spot)} · ${coordsLabel(spot.lat, spot.lng)}`,
                value: spot.hours,
                onSelect: () => openSpot(spot),
                details: [
                  ['Occurrences', spot.events],
                  ['Estimated excess cost', spot.excessRupees > 0 ? spot.excessRupees : null, '₹'],
                ],
              })),
            },
          ];
        }}
        columns={columns.map((c) => ({ ...c, sortKey: c.key }))}
        rows={pageRows}
        rowKey={(s) => s.id}
        loading={loading}
        error={error}
        onRetry={reload}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={onSort}
        activeFilters={activeFilters}
        showing={pageRows.length}
        total={visibleSpots.length}
        onRowClick={openSpot}
        emptyTitle="No idling recorded"
        emptyHint="No engine-on stops were found for this period and filter."
      />
    </ReportFrame>
  );
}
