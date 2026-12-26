import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, Columns3, Search } from 'lucide-react';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import DataTable from '@/components/ui/DataTable';
import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { idleTrend } from '@/components/operationalCharts/chartData';
import CellHint from '@/components/ui/CellHint';
import { inr, num } from '@/utils/formatMoney';
import { formatIst } from '@/utils/redesign/format';
import { ReportFooter } from '../Reports/reports/ReportFrame';
import { VehiclePicker } from '../Reports/reports/ReportEntityPicker';
import { HUB_DATE_PRESETS, presetRange, rangeLabel } from '../Mileage/mileageDates';
import { coordsLabel, hoursLabel } from '../PlaceHub/model/placeLabels';
import { resolvePlace } from '../../services/PlaceService';
import useIdlingData from './useIdlingData.js';
import { idleCellKey } from '../PlaceHub/model/idleSpots.js';
import { idlingDuration } from './idlingDuration.js';
import './Idling.css';

const PAGE_SIZE = 25;

const DURATION_OPTIONS = [
  { value: 'all', label: 'All idle durations' },
  { value: '0.5', label: '≥ 30 min' },
  { value: '2', label: '≥ 2 h' },
  { value: '8', label: '≥ 8 h' },
];

const ALL_COLUMN_KEYS = ['location', 'hours', 'events', 'trucks', 'durationShare', 'excessRupees'];

const COLUMN_LABELS = {
  location: 'Location',
  trucks: 'Vehicles',
  hours: 'Excess idle time',
  durationShare: 'Excess · normal',
  events: 'Occurrences',
  excessRupees: 'Excess waste',
};

function coordKeyFor(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

/** The spot's display name: a known zone, a resolved place, else "Unnamed area". */
function spotName(spot, resolvedNames = {}) {
  if (spot?.zoneNames?.[0]) return spot.zoneNames[0];
  const key = coordKeyFor(spot?.lat, spot?.lng);
  return (key && resolvedNames[key]?.label) || 'Unnamed area';
}

function matchesSearch(spot, q, resolvedNames = {}) {
  if (!q) return true;
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const key = coordKeyFor(spot?.lat, spot?.lng);
  const resolved = key ? resolvedNames[key] : null;
  return (
    spotName(spot, resolvedNames).toLowerCase().includes(needle) ||
    (resolved?.sub || '').toLowerCase().includes(needle) ||
    coordsLabel(spot.lat, spot.lng).toLowerCase().includes(needle) ||
    (spot.trucks || []).some((t) => t.toLowerCase().includes(needle))
  );
}

const SORTERS = {
  location: (a, b, resolvedNames) =>
    spotName(a, resolvedNames).localeCompare(spotName(b, resolvedNames)),
  hours: (a, b) => a.hours - b.hours,
  events: (a, b) => a.events - b.events,
  trucks: (a, b) => a.trucks.length - b.trucks.length,
  excessRupees: (a, b) => a.excessRupees - b.excessRupees,
  durationShare: (a, b) => a.durationShare - b.durationShare,
};

function durationLabel(duration) {
  if (duration.excessShare == null) return 'Duration split unavailable';
  const excess = Math.round(duration.excessShare * 100);
  const normal = Math.round(duration.normalShare * 100);
  const unknown = Math.round(duration.unknownShare * 100);
  return `${excess}% excess · ${normal}% normal${duration.unknownShare > 0 ? ` · ${unknown}% unclassified` : ''}`;
}

export default function IdlingPage() {
  useFullPageLayout();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const fallback = presetRange('7DAYS');
  const dates = searchParams.get('dates') || '';
  const paramFrom = searchParams.get('from') || '';
  const paramTo = searchParams.get('to') || '';
  const hasRange = Boolean(dates || paramFrom || paramTo);
  const activePreset = dates || (!paramFrom && !paramTo ? '7DAYS' : '');
  const from = hasRange ? paramFrom : fallback.from;
  const to = hasRange ? paramTo : fallback.to;
  const vehicle = searchParams.get('vehicle') || '';
  const q = searchParams.get('q') || '';
  const dur = searchParams.get('dur') || 'all';

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('excessRupees');
  const [sortOrder, setSortOrder] = useState('desc');
  const [viewToolbar, setViewToolbar] = useState(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [hiddenCols, setHiddenCols] = useState(() => new Set());
  const [resolvedNames, setResolvedNames] = useState({});
  const colMenuRef = useRef(null);

  useEffect(() => {
    if (!colMenuOpen) return undefined;
    const onDown = (e) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target)) {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [colMenuOpen]);

  const { history, spots, totals, loading, error, truncated, reload } = useIdlingData({
    from,
    to,
    vehicle,
  });

  // Resolve unnamed spots to their nearest named place via batched PlaceService.
  // Keyed by rounded coordinate (~11 m) so centroid shifts re-resolve cleanly.
  const settledKeysRef = useRef(new Set());
  useEffect(() => {
    const pending = new Map();
    for (const s of spots) {
      if (s.zoneNames?.[0]) continue;
      const key = coordKeyFor(s.lat, s.lng);
      if (!key || settledKeysRef.current.has(key) || pending.has(key)) continue;
      pending.set(key, { key, lat: s.lat, lng: s.lng });
    }
    if (!pending.size) return undefined;
    let alive = true;
    Promise.all(
      [...pending.values()].map(({ key, lat, lng }) =>
        resolvePlace(lat, lng)
          .then((place) => {
            const label = place?.source === 'UNMAPPED' ? null : place?.label;
            return { key, value: label ? { label, sub: place?.sub || null } : null };
          })
          .catch(() => {
            // Leave unnamed when lookup fails so the table still renders.
            return { key, value: null };
          }),
      ),
    ).then((results) => {
      if (!alive) return;
      const updates = {};
      for (const item of results) {
        settledKeysRef.current.add(item.key);
        if (item.value) updates[item.key] = item.value;
      }
      if (Object.keys(updates).length) {
        setResolvedNames((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const [key, value] of Object.entries(updates)) {
            const existing = prev[key];
            if (!existing || existing.label !== value.label || existing.sub !== value.sub) {
              next[key] = value;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    });
    return () => {
      alive = false;
    };
  }, [spots]);

  const displayName = (spot) => spotName(spot, resolvedNames);
  const displaySub = (spot) => {
    const key = coordKeyFor(spot?.lat, spot?.lng);
    return (key && resolvedNames[key]?.sub) || coordsLabel(spot.lat, spot.lng);
  };
  const duration = useMemo(() => idlingDuration(history), [history]);
  const timedSpots = useMemo(() => {
    const eventsBySpot = new Map();
    for (const event of history) {
      const id = idleCellKey(event.lat, event.lng);
      if (!eventsBySpot.has(id)) eventsBySpot.set(id, []);
      eventsBySpot.get(id).push(event);
    }
    return spots.map((spot) => {
      const duration = idlingDuration(eventsBySpot.get(spot.id) || []);
      return { ...spot, duration, durationShare: duration.excessShare };
    });
  }, [history, spots]);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next);
    setPage(1);
  };

  const applyPreset = (key) => {
    const r = presetRange(key);
    setPickOpen(false);
    updateParams({ dates: key, from: r.from, to: r.to });
  };

  const visibleSpots = useMemo(() => {
    const minHours = dur === 'all' ? 0 : Number(dur) || 0;
    const filtered = timedSpots.filter(
      (s) => s.hours >= minHours && matchesSearch(s, q, resolvedNames),
    );
    const sorter = SORTERS[sortBy] || SORTERS.excessRupees;
    const dir = sortOrder === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'excessRupees' || sortBy === 'durationShare') {
        if (a[sortBy] == null) return b[sortBy] == null ? 0 : 1;
        if (b[sortBy] == null) return -1;
      }
      return sorter(a, b, resolvedNames) * dir;
    });
  }, [timedSpots, dur, q, sortBy, sortOrder, resolvedNames]);

  const excessPct = duration.excessShare == null ? null : Math.round(duration.excessShare * 100);

  const totalPages = Math.max(1, Math.ceil(visibleSpots.length / PAGE_SIZE));
  const pageRows = visibleSpots.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const onSort = (key, order) => {
    setSortBy(order ? key : '');
    setSortOrder(order);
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

  const toggleCol = (key) => {
    setHiddenCols((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (ALL_COLUMN_KEYS.length - next.size > 1) next.add(key);
      return next;
    });
  };

  const allColumns = [
    {
      key: 'location',
      label: 'Location',
      sortable: true,
      render: (s) => (
        <div className="idle-cell-location">
          <strong>{displayName(s)}</strong>
          <span className="idle-ml-sub">{displaySub(s)}</span>
        </div>
      ),
    },
    {
      key: 'trucks',
      label: 'Vehicles',
      sortable: true,
      render: (s) => {
        const pct = s.durationShare == null ? null : Math.round(s.durationShare * 100);
        const isHigh = pct >= 50;
        return (
          <div>
            <span
              className={`idle-ml-pill ${isHigh ? 'idle-ml-pill--warn' : 'idle-ml-pill--info'}`}
            >
              {s.trucks.length
                ? s.trucks.length === 1
                  ? s.trucks[0]
                  : `${s.trucks[0]} +${s.trucks.length - 1}`
                : 'No vehicle'}
            </span>
            <span className="idle-ml-sub">
              {s.trucks.length > 1 ? (
                <CellHint
                  label={`Vehicles (${s.trucks.length})`}
                  details={s.trucks}
                  ariaLabel={`${s.trucks.length} vehicles: ${s.trucks.join(', ')}`}
                >
                  {`${s.trucks.length} trucks recorded`}
                </CellHint>
              ) : s.trucks.length === 1 ? (
                '1 truck recorded'
              ) : (
                '—'
              )}
            </span>
          </div>
        );
      },
    },
    {
      key: 'hours',
      label: 'Excess idle time',
      sortable: true,
      align: 'right',
      render: (s) => (
        <div className="idle-ml-num-stack">
          <strong className="idle-ml-primary">{hoursLabel(s.hours)}</strong>
          <span className="idle-ml-sub">{`${num(s.events)} ${s.events === 1 ? 'event' : 'events'}`}</span>
        </div>
      ),
    },
    {
      key: 'durationShare',
      label: 'Excess · normal',
      sortable: true,
      render: (s) => {
        const pct = s.durationShare == null ? null : Math.round(s.durationShare * 100);
        return (
          <div className="idle-ml-bar-wrap">
            {pct != null ? (
              <span className="idle-ml-dist-bar" aria-hidden="true">
                <b style={{ width: `${pct}%` }} />
              </span>
            ) : null}
            <span className="idle-ml-sub">{durationLabel(s.duration)}</span>
          </div>
        );
      },
    },
    {
      key: 'events',
      label: 'Occurrences',
      sortable: true,
      align: 'right',
      render: (s) => (
        <div className="idle-ml-num-stack">
          <strong className="idle-ml-primary">{num(s.events)}</strong>
          <span className="idle-ml-sub">recorded stops</span>
        </div>
      ),
    },
    {
      key: 'excessRupees',
      label: 'Excess waste',
      sortable: true,
      align: 'right',
      render: (s) => (
        <div className="idle-ml-num-stack">
          <strong className="idle-ml-primary">
            {s.excessRupees != null ? inr(s.excessRupees) : 'Unpriced'}
          </strong>
          {s.partial ? (
            <span className="idle-ml-sub">{hoursLabel(s.unpricedHours)} unpriced</span>
          ) : null}
          <span className="idle-ml-sub">{s.lastAt ? formatIst(s.lastAt) : '—'}</span>
        </div>
      ),
    },
  ];

  const columns = allColumns.filter((c) => !hiddenCols.has(c.key));
  const activeFilters = (vehicle ? 1 : 0) + (q ? 1 : 0) + (dur !== 'all' ? 1 : 0);

  return (
    <div className="idle-ml rpt">
      {/* Header matching Diesel & Mileage */}
      <header className="idle-ml-header">
        <div>
          <h1 className="idle-ml-title">Idling</h1>
          <p className="idle-ml-subtitle">{`Where your fleet idles · ${rangeLabel({ from, to })}`}</p>
        </div>
        {totals.liveCount ? (
          <a href="/live-tracking" className="idle-ml-live-btn">
            <span className="idle-ml-live-dot" aria-hidden="true" />
            {totals.liveCount} {totals.liveCount === 1 ? 'truck' : 'trucks'} idling now →
          </a>
        ) : null}
      </header>

      {/* 4 KPI cards matching Diesel & Mileage */}
      <section className="idle-ml-kpis" aria-label="Idling summary">
        <div className="idle-ml-kpi">
          <div className="idle-ml-kpi-head">
            <span className="idle-ml-kpi-label">Excess idle time</span>
          </div>
          <div className="idle-ml-kpi-valrow">
            <strong className="idle-ml-kpi-val">{hoursLabel(totals.hours)}</strong>
            <span className="idle-ml-kpi-unit">engine-on</span>
          </div>
          <small className="idle-ml-kpi-note">
            Confirmed engine-on excess idling in this period
          </small>
        </div>

        <div className="idle-ml-kpi">
          <div className="idle-ml-kpi-head">
            <span className="idle-ml-kpi-label">Estimated idle cost</span>
          </div>
          <div className="idle-ml-kpi-valrow">
            <strong className="idle-ml-kpi-val">
              {totals.excessRupees != null ? inr(totals.excessRupees) : 'Unpriced'}
            </strong>
            <span className="idle-ml-kpi-unit">estimated</span>
          </div>
          <small className="idle-ml-kpi-note">
            {totals.partial
              ? 'Partial total: some confirmed idle hours remain unpriced'
              : 'Cost for confirmed excess idling in this period'}
          </small>
        </div>

        <div className="idle-ml-kpi">
          <div className="idle-ml-kpi-head">
            <span className="idle-ml-kpi-label">Idling spots</span>
          </div>
          <div className="idle-ml-kpi-valrow">
            <strong className="idle-ml-kpi-val">{num(totals.spots)}</strong>
            <span className="idle-ml-kpi-unit">
              {excessPct == null ? 'Duration split unavailable' : `${excessPct}% excess`}
            </span>
          </div>
          {excessPct != null ? (
            <span className="idle-ml-kpi-bar" aria-hidden="true">
              <span className="idle-ml-kpi-bar-excess" style={{ width: `${excessPct}%` }} />
              <span
                className="idle-ml-kpi-bar-rest"
                style={{ width: `${Math.round(duration.normalShare * 100)}%` }}
              />
            </span>
          ) : null}
          <small className="idle-ml-kpi-note">Distinct locations (~250 m) where trucks idled</small>
        </div>

        <div className="idle-ml-kpi">
          <div className="idle-ml-kpi-head">
            <span className="idle-ml-kpi-label">Trucks idling</span>
            {totals.liveCount ? (
              <span className="idle-ml-kpi-alert">{`${totals.liveCount} idling now`}</span>
            ) : null}
          </div>
          <div className="idle-ml-kpi-valrow">
            <strong className="idle-ml-kpi-val">{num(totals.trucks)}</strong>
            <span className="idle-ml-kpi-unit">trucks</span>
          </div>
          <small className="idle-ml-kpi-note">Vehicles with at least one idle in this period</small>
        </div>
      </section>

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

      {/* Main white card: exact Mileage Dates row + Search/View/Columns row + Table/Chart */}
      <section className="idle-ml-card">
        {/* Row 1: Dates */}
        <div className="idle-ml-dates-row">
          <div className="idle-ml-dates-left">
            <span className="idle-ml-row-label">Dates</span>
            <div className="idle-ml-seg" role="group" aria-label="Date presets">
              {HUB_DATE_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  aria-pressed={activePreset === preset.key}
                  className={`idle-ml-seg-btn${activePreset === preset.key ? ' is-on' : ''}`}
                  onClick={() => applyPreset(preset.key)}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={pickOpen}
                className={`idle-ml-seg-btn${pickOpen ? ' is-on' : ''}`}
                onClick={() => setPickOpen((o) => !o)}
              >
                <Calendar size={13} aria-hidden="true" />
                Pick dates
              </button>
            </div>
          </div>

          <div className="idle-ml-dates-right">
            <span className="idle-ml-range-text">{rangeLabel({ from, to })}</span>
            <div className="idle-ml-select-wrap">
              <span className="idle-ml-row-label">Min idle</span>
              <select
                aria-label="Min idle time"
                className="idle-ml-select"
                value={dur}
                onChange={(e) =>
                  updateParams({ dur: e.target.value === 'all' ? '' : e.target.value })
                }
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {pickOpen ? (
          <div className="idle-ml-custom-dates">
            <label>
              From{' '}
              <input
                type="date"
                aria-label="From"
                value={from}
                max={to || undefined}
                onChange={(e) => updateParams({ dates: '', from: e.target.value })}
              />
            </label>
            <label>
              To{' '}
              <input
                type="date"
                aria-label="To"
                value={to}
                min={from || undefined}
                onChange={(e) => updateParams({ dates: '', to: e.target.value })}
              />
            </label>
          </div>
        ) : null}

        {/* Row 2: Search records + Vehicle + Table/Chart View + Columns */}
        <div className="idle-ml-controls-block">
          <span className="idle-ml-row-label">Search records</span>
          <div className="idle-ml-controls-row">
            <div className="idle-ml-search-box">
              <Search size={14} className="idle-ml-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="idle-ml-search-input"
                value={q}
                onChange={(e) => updateParams({ q: e.target.value })}
                placeholder="Truck number or place"
                aria-label="Search place or vehicle"
              />
            </div>

            <VehiclePicker
              value={vehicle || 'all'}
              valueLabel={vehicle}
              onChange={(_id, row) => updateParams({ vehicle: row?.label || '' })}
            />

            <div ref={setViewToolbar} />

            <div className="idle-ml-col-wrap" ref={colMenuRef}>
              <button
                type="button"
                className="idle-ml-col-btn"
                aria-expanded={colMenuOpen}
                onClick={() => setColMenuOpen((o) => !o)}
              >
                <Columns3 size={14} aria-hidden="true" />
                Columns
              </button>
              {colMenuOpen ? (
                <div className="idle-ml-col-menu" role="menu">
                  {ALL_COLUMN_KEYS.map((key) => (
                    <label key={key} className="idle-ml-col-item">
                      <input
                        type="checkbox"
                        aria-label={COLUMN_LABELS[key]}
                        checked={!hiddenCols.has(key)}
                        onChange={() => toggleCol(key)}
                      />
                      <span>{COLUMN_LABELS[key]}</span>
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          {truncated ? (
            <span className="idle-trunc">
              Showing the most recent idles only — narrow the dates or pick a vehicle to see the
              rest.
            </span>
          ) : null}
        </div>

        <div className="idle-ml-table-head">
          <span>Spots</span>
          <span className="idle-ml-count">{visibleSpots.length}</span>
        </div>

        <OperationalView
          toolbarTarget={viewToolbar}
          loading={loading}
          error={error}
          onRetry={reload}
          emptyTitle="No idling recorded for this period and filter."
          charts={() => {
            const ids = new Set(visibleSpots.map((spot) => spot.id));
            return [
              idleTrend(history.filter((event) => ids.has(idleCellKey(event.lat, event.lng)))),
              {
                title: 'Excess idle hours by location',
                unit: 'h',
                points: visibleSpots.map((spot) => ({
                  id: spot.id,
                  label: `${displayName(spot)} · ${coordsLabel(spot.lat, spot.lng)}`,
                  value: spot.hours,
                  onSelect: () => openSpot(spot),
                  details: [
                    ['Occurrences', spot.events],
                    ['Estimated excess cost', spot.excessRupees, '₹'],
                  ],
                })),
              },
            ];
          }}
        >
          <DataTable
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
          <div className="idle-ml-footer">
            <ReportFooter
              summary={`${visibleSpots.length} ${visibleSpots.length === 1 ? 'spot' : 'spots'}`}
              page={page}
              totalPages={totalPages}
              onPage={setPage}
            />
          </div>
        </OperationalView>
      </section>
    </div>
  );
}
