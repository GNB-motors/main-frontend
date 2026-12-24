import { useState } from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import EnterprisePagination from '@/components/ui/EnterprisePagination';
import { DASH } from '@/utils/redesign/format';
import telematicsRows from '../telematicsRows';
import telematicsLoadNow from '../telematicsLoadNow';
import telematicsDistanceCheck from '../telematicsDistanceCheck';
import TelematicsCharts from './TelematicsCharts';
import telematicsFuelNote from '../telematicsFuelNote';
import telematicsDefNote from '../telematicsDefNote';
import InfoTip from '../../../components/redesign/InfoTip';
import '@/components/ui/designScope.css';
import './telematicsMileage.css';

const pageSize = 15;
const num = (v, digits = 0, minDigits = digits) =>
  v == null || !Number.isFinite(v)
    ? DASH
    : v.toLocaleString('en-IN', {
        minimumFractionDigits: minDigits,
        maximumFractionDigits: digits,
      });

function NowCell({ row }) {
  const now = telematicsLoadNow(row);
  return (
    <div className="tmil-now">
      <span className={`tmil-pill tmil-pill--${now.tone}`}>{now.label}</span>
      {now.when || now.place ? (
        <span className="tmil-sub" title={now.place || undefined}>
          {[now.when, now.place].filter(Boolean).join(' · ')}
        </span>
      ) : null}
    </div>
  );
}

function SplitCell({ row }) {
  const { loadedKm, emptyKm, otherKm } = row;
  if (loadedKm == null || emptyKm == null) {
    return row.hasData ? <span className="tmil-chip">No trip legs</span> : DASH;
  }
  const total = loadedKm + emptyKm + (otherKm || 0);
  const width = (v) => `${total > 0 ? (v / total) * 100 : 0}%`;
  return (
    <div
      className="tmil-cell-split"
      role="img"
      aria-label={`Loaded ${num(loadedKm)} km, empty ${num(emptyKm)} km, outside trips ${num(otherKm)} km`}
    >
      <div className="tmil-split tmil-split--row">
        <span className="tmil-split-loaded" style={{ width: width(loadedKm) }} />
        <span className="tmil-split-empty" style={{ width: width(emptyKm) }} />
        <span className="tmil-split-other" style={{ width: width(otherKm || 0) }} />
      </div>
      <span className="tmil-sub tmil-mono">
        {num(loadedKm)} · {num(emptyKm)} · {num(otherKm)}
      </span>
    </div>
  );
}

const columns = [
  {
    key: 'registrationNumber',
    label: 'Truck',
    render: (row) => <span className="tmil-plate">{row.registrationNumber}</span>,
  },
  { key: 'currentLoad', label: 'Now', render: (row) => <NowCell row={row} /> },
  {
    key: 'odometerKm',
    label: 'Distance, km',
    align: 'right',
    sortable: true,
    render: (row) => {
      const check = telematicsDistanceCheck(row);
      return (
        <div className="tmil-num">
          <span>{num(row.odometerKm)}</span>
          {row.gpsKm != null ? (
            <span
              className={`tmil-sub${check.flagged ? ' tmil-sub--warn' : ''}`}
              title={check.text || undefined}
            >
              GPS {num(row.gpsKm)}
              {check.flagged ? ' · check' : ''}
            </span>
          ) : null}
          {row.odometerSource === 'GPS_FEED' ? (
            <span className="tmil-sub">tracker odometer</span>
          ) : null}
        </div>
      );
    },
  },
  {
    key: 'loadedKm',
    label: 'Loaded · empty · outside, km',
    sortable: true,
    render: (row) => <SplitCell row={row} />,
  },
  {
    key: 'fuelL',
    label: 'Diesel, L',
    align: 'right',
    sortable: true,
    render: (row) => (
      <div className="tmil-num">
        <span>{num(row.fuelL, 1, 0)}</span>
        {telematicsFuelNote(row) ? (
          <span className="tmil-sub">{telematicsFuelNote(row)}</span>
        ) : null}
      </div>
    ),
  },
  {
    key: 'kmPerL',
    label: 'Mileage (km/L)',
    align: 'right',
    sortable: true,
    render: (row) => (
      <div className="tmil-num">
        <strong>{num(row.kmPerL, 2)}</strong>
        {row.gpsKmPerL != null ? (
          <span className="tmil-sub">GPS {num(row.gpsKmPerL, 2)}</span>
        ) : null}
      </div>
    ),
  },
  {
    key: 'defConsumedL',
    label: 'DEF used, L',
    align: 'right',
    sortable: true,
    render: (row) => (
      <div className="tmil-num">
        <span>{num(row.defConsumedL, 1, 0)}</span>
        {telematicsDefNote(row) && <span className="tmil-sub">{telematicsDefNote(row)}</span>}
      </div>
    ),
  },
  {
    key: 'defToFuelRatioPct',
    label: 'DEF % of diesel',
    align: 'right',
    sortable: true,
    render: (row) =>
      row.defToFuelRatioPct == null ? (
        DASH
      ) : (
        <span className="inline-flex items-center justify-end gap-1">
          {num(row.defToFuelRatioPct, 2)}%
          <InfoTip
            label={`How DEF percentage is calculated for ${row.registrationNumber}`}
            text="DEF used ÷ diesel used × 100, using only the same periods with valid DEF reports. With partial DEF data, the diesel used for this percentage can differ from the full diesel total shown."
            basis={`${num(row.defMatchedFuelL, 1, 0)} L diesel over ${num(row.defCoverageHours, 2)} reported hours`}
          />
        </span>
      ),
  },
];

/** The telematics table; its read is shared with the hub's top figures (useTelematicsMileage). */
export default function TelematicsMileageView({
  range,
  fleet,
  searchQuery = '',
  sort: controlledSort,
  onSort: onControlledSort,
  page: controlledPage,
  onPageChange: onControlledPageChange,
  toolbarTarget = null,
}) {
  const [localSort, setLocalSort] = useState({ sortBy: 'odometerKm', order: 'desc' });
  const [localPage, setLocalPage] = useState(1);
  const sort = controlledSort || localSort;
  const setSort = onControlledSort || setLocalSort;
  const page = controlledPage ?? localPage;
  const setPage = onControlledPageChange || setLocalPage;
  const serverPaged = Boolean(fleet.data?.meta);
  const rawRows = fleet.data?.vehicles;
  const scoped = serverPaged
    ? rawRows || []
    : telematicsRows(rawRows, { manufacturer: range.manufacturer });
  const rows = serverPaged ? scoped : telematicsRows(scoped, { search: searchQuery, ...sort });
  const scope = JSON.stringify([range.from, range.to, range.manufacturer, searchQuery, sort]);
  const [currentScope, setCurrentScope] = useState(scope);
  if (currentScope !== scope) {
    setCurrentScope(scope);
    if (!serverPaged) setPage(1);
  }
  const totalItems = serverPaged ? fleet.data.meta.total ?? rows.length : rows.length;
  const totalPages = serverPaged
    ? fleet.data.meta.totalPages || 1
    : Math.max(1, Math.ceil(rows.length / pageSize));
  const activePage = serverPaged ? fleet.data.meta.page || page : Math.min(page, totalPages);
  const pageRows = serverPaged
    ? rows
    : rows.slice((activePage - 1) * pageSize, activePage * pageSize);
  const chartRows = fleet.data?.chart || rows;
  return (
    <div className="ui-design tmil">
      <div className="tmil-table">
        <OperationalTable
          toolbarTarget={toolbarTarget}
          chartView={<TelematicsCharts rows={chartRows} />}
          columns={columns}
          rows={pageRows}
          rowKey={(row) => row.registrationNumber}
          toolbarLead={
            <p className="tmil-table-title">
              Trucks <span>{totalItems}</span>
            </p>
          }
          sortBy={sort.sortBy}
          sortOrder={sort.order}
          onSort={(sortBy) => {
            const next =
              sort.sortBy === sortBy
                ? { sortBy, order: sort.order === 'asc' ? 'desc' : 'asc' }
                : { sortBy, order: 'desc' };
            setSort(next);
            if (serverPaged) setPage(1);
          }}
          loading={fleet.loading && !fleet.data}
          error={fleet.error}
          onRetry={fleet.refetch}
          emptyTitle="No trucks match these filters"
          pagination={
            <EnterprisePagination
              page={activePage}
              pageSize={pageSize}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setPage}
            />
          }
        />
      </div>
      <p className="tmil-foot">
        Distance is the engine odometer, with GPS underneath; GPS joins fixes a few minutes apart,
        so it reads a little short. Diesel is the engine&apos;s own fuel report: the settled total
        of each finished day, and today hour by hour, about an hour behind. km/L divides it by the
        km of the same hours, so a day without fuel is left out of both. Loaded and empty come from
        trip legs, so a trip still running counts once it ends. &quot;Now&quot; is where each truck
        stands right now, whatever dates are picked. DEF uses the same daily-report approach, with
        hourly fallback. Its percentage uses diesel from the same periods with valid DEF readings.
        Missing DEF is shown as —.
      </p>
    </div>
  );
}
