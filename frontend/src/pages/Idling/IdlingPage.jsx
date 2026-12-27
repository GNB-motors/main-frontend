import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useFullPageLayout } from '@/hooks/usePageLayout';
import DataTable from '@/components/ui/DataTable';
import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { idleTrend } from '@/components/operationalCharts/chartData';
import { ReportFooter } from '../Reports/reports/ReportFrame';
import { VehiclePicker } from '../Reports/reports/ReportEntityPicker';
import EventRangePicker from '@/components/EventRange/EventRangePicker';
import { HUB_DATE_PRESETS, presetRange } from '../Mileage/mileageDates';
import { coordsLabel } from '../PlaceHub/model/placeLabels';
import useIdlingData from './useIdlingData.js';
import useIdlingNow from './useIdlingNow.js';
import useSpotNames from './useSpotNames.js';
import { idlingDuration } from './idlingDuration.js';
import { idlingPeriodText, spotIdOf } from './idlingText.js';
import {
  displaySpotName,
  filterSpots,
  nextSpotSort,
  sortSpots,
  timedSpots,
} from './idlingSpotRows.js';
import { SPOT_COLUMNS } from './idlingSpotColumns.js';
import SpotCell from './SpotCell.jsx';
import IdlingColumnMenu from './IdlingColumnMenu.jsx';
import IdlingCoverage from './IdlingCoverage.jsx';
import { engineMeasured, measuredNote } from './idlingCoverageModel.js';
import IdlingKpis from './IdlingKpis.jsx';
import './Idling.css';

const PAGE_SIZE = 25;

const DURATION_OPTIONS = [
  { value: 'all', label: 'All idle durations' },
  { value: '0.5', label: '≥ 30 min' },
  { value: '2', label: '≥ 2 h' },
  { value: '8', label: '≥ 8 h' },
];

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
  const [sort, setSort] = useState({ sortBy: 'excessRupees', sortOrder: 'desc' });
  const [viewToolbar, setViewToolbar] = useState(null);
  const [hiddenCols, setHiddenCols] = useState(() => new Set());

  const { history, spots, totals, keyOn, measured, limitMin, loading, error, truncated, reload } =
    useIdlingData({ from, to, vehicle });

  const idlingNow = useIdlingNow();

  const names = useSpotNames(spots);
  const duration = useMemo(() => idlingDuration(history), [history]);
  const rows = useMemo(() => timedSpots(spots, history), [spots, history]);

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
    updateParams({ dates: key, from: r.from, to: r.to });
  };

  const visibleSpots = useMemo(() => {
    const minHours = dur === 'all' ? 0 : Number(dur) || 0;
    return sortSpots(filterSpots(rows, { minHours, q, names }), { ...sort, names });
  }, [rows, dur, q, sort, names]);

  const totalPages = Math.max(1, Math.ceil(visibleSpots.length / PAGE_SIZE));
  const pageRows = visibleSpots.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // The page decides the next order itself (see nextSpotSort) and shows it from the top.
  const onSort = (key) => {
    setSort((current) => nextSpotSort(current, key));
    setPage(1);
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
      else if (SPOT_COLUMNS.length - next.size > 1) next.add(key);
      return next;
    });
  };

  const columns = SPOT_COLUMNS.filter((c) => !hiddenCols.has(c.key)).map((c) => ({
    ...c,
    render: (spot) => <SpotCell column={c.key} spot={spot} names={names} />,
  }));
  const activeFilters = (vehicle ? 1 : 0) + (q ? 1 : 0) + (dur !== 'all' ? 1 : 0);

  return (
    <div className="idle-ml rpt">
      {/* Header matching Diesel & Mileage */}
      <header className="idle-ml-header">
        <div>
          <h1 className="idle-ml-title">Idling</h1>
          <p className="idle-ml-subtitle">{`Where your fleet idles · ${idlingPeriodText({ from, to })}`}</p>
        </div>
        {idlingNow ? (
          <Link to="/live-tracking?status=idling" className="idle-ml-live-btn">
            <span className="idle-ml-live-dot" aria-hidden="true" />
            {idlingNow} {idlingNow === 1 ? 'truck' : 'trucks'} idling now →
          </Link>
        ) : null}
      </header>

      <IdlingKpis
        totals={totals}
        limitMin={limitMin}
        duration={duration}
        measured={engineMeasured(measured, totals)}
        note={measuredNote(measured)}
        idlingNow={vehicle ? null : idlingNow}
      />

      {!loading && !error ? (
        <IdlingCoverage totals={totals} limitMin={limitMin} keyOn={keyOn} measured={measured} />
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
              <EventRangePicker
                value={{ from, to }}
                align="start"
                className={`idle-ml-seg-btn${activePreset ? '' : ' is-on'}`}
                onChange={(range) => updateParams({ dates: '', ...range })}
              />
            </div>
          </div>

          <div className="idle-ml-dates-right">
            <span className="idle-ml-range-text">{idlingPeriodText({ from, to })}</span>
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

            <IdlingColumnMenu hidden={hiddenCols} onToggle={toggleCol} />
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
              idleTrend(history.filter((event) => ids.has(spotIdOf(event)))),
              {
                title: 'Excess idle hours by location',
                unit: 'h',
                points: visibleSpots.map((spot) => ({
                  id: spot.id,
                  label: `${displaySpotName(spot, names)} · ${coordsLabel(spot.lat, spot.lng)}`,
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
            columns={columns}
            rows={pageRows}
            rowKey={(s) => s.id}
            loading={loading}
            error={error}
            onRetry={reload}
            sortBy={sort.sortBy}
            sortOrder={sort.sortOrder}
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
