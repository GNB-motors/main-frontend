import { Link } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { fleetViewService } from '../../services/fleetViewService';
import { formatDuration, formatIst, formatIstDate } from '../../utils/redesign/format';
import ToneBadge from '../../components/redesign/ToneBadge';
import NotYetAvailable from '../../components/redesign/NotYetAvailable';
import EnterprisePagination from '../../components/ui/EnterprisePagination';
import DataTable from '../../components/ui/DataTable';
import ToolbarPortal from '../../components/ui/ToolbarPortal';
import FilterSelect from './FilterSelect';
import {
  placeOptions,
  placeText,
  readMinStay,
  reasonText,
  stayOptions,
  truckOptions,
  visitLinks,
} from './tripHistoryModel';
import { rangeToParams, readRange } from './tripRange';
import { withParams } from './tripViews';

const LIMIT = 50;

const columnsFor = (returnTo) => [
  {
    key: 'arrived',
    label: 'Arrived',
    render: (item) =>
      item.arrivedAt
        ? formatIst(item.arrivedAt, { withDate: true })
        : formatIstDate(item.register?.date),
  },
  { key: 'truck', label: 'Truck', render: (item) => item.registrationNumber },
  { key: 'place', label: 'Place', render: placeText },
  {
    key: 'stayed',
    label: 'Stayed',
    render: (item) => (item.dwellMin == null ? '—' : formatDuration(item.dwellMin)),
  },
  {
    key: 'reason',
    label: 'Reason',
    // The register rows come from the oil report: nobody should take them for GPS.
    render: (item) =>
      item.kind === 'REGISTER_TRIP' ? (
        <ToneBadge tone="info">From oil report</ToneBadge>
      ) : (
        (reasonText(item.purpose) ?? '—')
      ),
  },
  {
    key: 'actions',
    label: 'Trip',
    render: (item) => {
      const links = visitLinks(item, returnTo);
      return (
        <span className="atx-history-links">
          {links.map ? <Link to={links.map}>See on map →</Link> : null}
          {links.trip ? <Link to={links.trip}>Trip →</Link> : null}
        </span>
      );
    },
  },
];

const rowKey = (item) =>
  `${item.kind}-${item.registrationNumber}-${item.arrivedAt ?? item.register?.date}-${item.place?.id ?? ''}`;

/**
 * Stop history: where a truck has been, and when.
 *
 * It answers the question an owner actually has: "when was this truck last at
 * that plant?". The period, the truck, the place and the minimum stay are the
 * page's own URL, so a link and the Back button bring the same list back.
 */
export default function TripHistoryTab({ vehicle, params, setParams, toolbarTarget = null }) {
  const site = params.get('site') || '';
  const minStay = readMinStay(params.get('minDwellMin'));
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  const query = {
    ...(vehicle.plate ? { vehicle: vehicle.plate } : {}),
    ...rangeToParams(readRange(params)),
    ...(minStay ? { minDwellMin: minStay, sort: 'longest' } : {}),
  };
  const queryKey = JSON.stringify(query);
  const scope = JSON.stringify([queryKey, site, page]);
  // The history is asked for by plate: wait until the chosen truck has one.
  const ready = !vehicle.resolving;
  const { data, loading, error, refetch } = useApi(
    (signal) =>
      fleetViewService.getTripsHistory({
        ...query,
        ...(site ? { site } : {}),
        limit: LIMIT,
        page,
        signal,
      }),
    [scope],
    { scopeKey: scope, enabled: ready },
  );
  // With a place chosen the answer counts that place only: the other choices
  // come from the same question without it.
  const everyPlace = useApi(
    (signal) => fleetViewService.getTripsHistory({ ...query, limit: 1, page: 1, signal }),
    [queryKey],
    { scopeKey: queryKey, enabled: ready && Boolean(site) },
  );

  if (error?.status === 404) return <NotYetAvailable what="Stop history" />;

  const items = Array.isArray(data?.items) ? data.items : [];
  const total = data?.total ?? items.length;
  const change = (changes) => setParams(withParams(params, changes));
  const trucks = truckOptions(vehicle.vehicles, vehicle.plate);
  const truck = vehicle.id || vehicle.plate;

  return (
    <>
      <ToolbarPortal target={toolbarTarget} className="atx-tools atx-tools--view">
        <FilterSelect
          label="Truck"
          value={truck}
          options={trucks}
          onChange={(id) => change({ vehicleId: id, vehicle: '' })}
        />
        <FilterSelect
          label="Place"
          value={site}
          options={placeOptions((site ? everyPlace.data : data)?.countsByPlace, site)}
          onChange={(id) => change({ site: id })}
        />
        <FilterSelect
          label="Stayed"
          value={minStay ? String(minStay) : ''}
          options={stayOptions(minStay)}
          onChange={(minutes) => change({ minDwellMin: minutes })}
        />
        <span className="atx-tools-note">{minStay ? 'The longest stays first' : null}</span>
      </ToolbarPortal>
      {data?.truncated ? (
        <p role="status" className="atx-view-note">
          Only part of this history could be loaded. Narrow the dates to see the remaining visits.
        </p>
      ) : null}
      <DataTable
        toolbarTarget={toolbarTarget}
        columns={columnsFor(`/auto-trips?${params}`)}
        rows={items}
        rowKey={rowKey}
        loading={loading || !ready}
        error={error}
        onRetry={refetch}
        showing={items.length}
        total={total}
        paginated
        pagination={
          total > LIMIT ? (
            <EnterprisePagination
              page={page}
              totalPages={Math.ceil(total / LIMIT)}
              totalItems={total}
              pageSize={LIMIT}
              onPageChange={(next) => {
                const updated = withParams(params, {});
                if (next > 1) updated.set('page', next);
                setParams(updated);
              }}
            />
          ) : null
        }
        emptyTitle="No visits found"
        emptyHint="History is kept from 15 Sep (GPS) and 1 Apr (your oil report)."
      />
    </>
  );
}
