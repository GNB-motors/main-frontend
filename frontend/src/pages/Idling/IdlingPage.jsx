import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BarChart3, Calendar, Columns3, Search, Table2 } from 'lucide-react';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import DataTable from '@/components/ui/DataTable';
import CellHint from '@/components/ui/CellHint';
import { inr, num } from '@/utils/formatMoney';
import { formatIst } from '@/utils/redesign/format';
import { ReportFooter } from '../Reports/reports/ReportFrame';
import { VehiclePicker } from '../Reports/reports/ReportEntityPicker';
import { HUB_DATE_PRESETS, presetRange, rangeLabel } from '../Mileage/mileageDates';
import { coordsLabel, hoursLabel } from '../PlaceHub/model/placeLabels';
import useIdlingData from './useIdlingData.js';
import './Idling.css';

const PAGE_SIZE = 25;

const DURATION_OPTIONS = [
  { value: 'all', label: 'All idle durations' },
  { value: '0.5', label: '≥ 30 min' },
  { value: '2', label: '≥ 2 h' },
  { value: '8', label: '≥ 8 h' },
];

const ALL_COLUMN_KEYS = ['location', 'hours', 'events', 'trucks', 'excessRupees', 'lastAt'];

const COLUMN_LABELS = {
  location: 'Location',
  trucks: 'Vehicles',
  hours: 'Idle time',
  excessRupees: 'Excess · normal',
  events: 'Occurrences',
  lastAt: 'Excess waste',
};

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
  const activePreset = dates || (!paramFrom && !paramTo ? '7DAYS' : '');
  const from = hasRange ? paramFrom : fallback.from;
  const to = hasRange ? paramTo : fallback.to;
  const vehicle = searchParams.get('vehicle') || '';
  const q = searchParams.get('q') || '';
  const dur = searchParams.get('dur') || 'all';

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('excessRupees');
  const [sortOrder, setSortOrder] = useState('desc');
  const [viewMode, setViewMode] = useState('table');
  const [pickOpen, setPickOpen] = useState(false);
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [hiddenCols, setHiddenCols] = useState(() => new Set());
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

  const { spots, totals, loading, error, truncated, reload } = useIdlingData({ from, to, vehicle });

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
    const filtered = spots.filter((s) => s.hours >= minHours && matchesSearch(s, q));
    const sorter = SORTERS[sortBy] || SORTERS.excessRupees;
    const dir = sortOrder === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => sorter(a, b) * dir);
  }, [spots, dur, q, sortBy, sortOrder]);

  const excessPct = useMemo(() => {
    if (!spots.length) return 0;
    const totalHours = spots.reduce((sum, s) => sum + (s.hours || 0), 0);
    if (!totalHours) return 0;
    const excessHours = spots.reduce((sum, s) => sum + (s.hours || 0) * (s.excessShare || 0), 0);
    return Math.min(100, Math.max(0, Math.round((excessHours / totalHours) * 100)));
  }, [spots]);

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
          <strong>{spotName(s)}</strong>
          <span className="idle-ml-sub">{coordsLabel(s.lat, s.lng)}</span>
        </div>
      ),
    },
    {
      key: 'trucks',
      label: 'Vehicles',
      sortable: true,
      render: (s) => {
        const pct = Math.min(100, Math.max(0, Math.round((s.excessShare || 0) * 100)));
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
      label: 'Idle time',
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
      key: 'excessRupees',
      label: 'Excess · normal',
      sortable: true,
      render: (s) => {
        const pct = Math.min(100, Math.max(0, Math.round((s.excessShare || 0) * 100)));
        const restPct = 100 - pct;
        return (
          <div className="idle-ml-bar-wrap">
            <span className="idle-ml-dist-bar" aria-hidden="true">
              <b style={{ width: `${pct}%` }} />
            </span>
            <span className="idle-ml-sub">{`${pct}% excess · ${restPct}% normal`}</span>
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
      key: 'lastAt',
      label: 'Excess waste',
      sortable: true,
      align: 'right',
      render: (s) => (
        <div className="idle-ml-num-stack">
          <strong className="idle-ml-primary">{s.excessRupees ? inr(s.excessRupees) : '—'}</strong>
          <span className="idle-ml-sub">{s.lastAt ? formatIst(s.lastAt) : '—'}</span>
        </div>
      ),
    },
  ];

  const columns = allColumns.filter((c) => !hiddenCols.has(c.key));
  const chartRows = [...visibleSpots].sort((a, b) => b.hours - a.hours).slice(0, 12);
  const maxChartHours = chartRows[0]?.hours || 1;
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
            <span className="idle-ml-kpi-label">Idle time</span>
          </div>
          <div className="idle-ml-kpi-valrow">
            <strong className="idle-ml-kpi-val">{hoursLabel(totals.hours)}</strong>
            <span className="idle-ml-kpi-unit">engine-on</span>
          </div>
          <small className="idle-ml-kpi-note">Total engine-on idling in this period</small>
        </div>

        <div className="idle-ml-kpi">
          <div className="idle-ml-kpi-head">
            <span className="idle-ml-kpi-label">Fuel wasted</span>
          </div>
          <div className="idle-ml-kpi-valrow">
            <strong className="idle-ml-kpi-val">
              {totals.excessRupees ? inr(totals.excessRupees) : '—'}
            </strong>
            <span className="idle-ml-kpi-unit">estimated</span>
          </div>
          <small className="idle-ml-kpi-note">
            Excess idling, priced where idle rate is measured
          </small>
        </div>

        <div className="idle-ml-kpi">
          <div className="idle-ml-kpi-head">
            <span className="idle-ml-kpi-label">Idling spots</span>
          </div>
          <div className="idle-ml-kpi-valrow">
            <strong className="idle-ml-kpi-val">{num(totals.spots)}</strong>
            <span className="idle-ml-kpi-unit">{`${excessPct}% excess`}</span>
          </div>
          <span className="idle-ml-kpi-bar" aria-hidden="true">
            <span className="idle-ml-kpi-bar-excess" style={{ width: `${excessPct}%` }} />
            <span className="idle-ml-kpi-bar-rest" style={{ width: `${100 - excessPct}%` }} />
          </span>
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
                value={from}
                max={to || undefined}
                onChange={(e) => updateParams({ dates: '', from: e.target.value })}
              />
            </label>
            <label>
              To{' '}
              <input
                type="date"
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

            <div className="idle-ml-seg" role="group" aria-label="Display view">
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                className={`idle-ml-seg-btn${viewMode === 'table' ? ' is-on' : ''}`}
                onClick={() => setViewMode('table')}
              >
                <Table2 size={14} aria-hidden="true" />
                Table View
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'chart'}
                className={`idle-ml-seg-btn${viewMode === 'chart' ? ' is-on' : ''}`}
                onClick={() => setViewMode('chart')}
              >
                <BarChart3 size={14} aria-hidden="true" />
                Chart View
              </button>
            </div>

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

        {viewMode === 'chart' ? (
          <div className="idle-ml-chart-wrap" aria-label="Idling spots chart">
            {!chartRows.length ? (
              <p className="idle-trunc">No idling recorded for this period and filter.</p>
            ) : (
              chartRows.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="idle-ml-chart-row"
                  onClick={() => openSpot(s)}
                >
                  <span className="idle-ml-chart-name">{spotName(s)}</span>
                  <span className="idle-ml-chart-track" aria-hidden="true">
                    <b style={{ width: `${Math.max(2, (100 * s.hours) / maxChartHours)}%` }} />
                  </span>
                  <span className="idle-ml-chart-val">{hoursLabel(s.hours)}</span>
                </button>
              ))
            )}
          </div>
        ) : (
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
        )}

        <div className="idle-ml-footer">
          <ReportFooter
            summary={`${visibleSpots.length} ${visibleSpots.length === 1 ? 'spot' : 'spots'}`}
            page={page}
            totalPages={totalPages}
            onPage={setPage}
          />
        </div>
      </section>
    </div>
  );
}
