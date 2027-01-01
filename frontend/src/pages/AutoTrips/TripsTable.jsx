import { useNavigate } from 'react-router-dom';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { fmtDayTime } from './autoTripFormat';
import { tripDetailHref } from './tripWorkspace';

// Lean by default: Truck · Route · Driver · Left plant · Total km · Missing docs ·
// Status. The rest are one click away in the column menu, and a customer's choice
// is remembered.
const HIDDEN_BY_DEFAULT = [
  'time',
  'burnedL',
  'kmPerL',
  'sap',
  'loadTonnes',
  'loadFreight',
  'loadMargin',
];

const chartLabel = (trip) =>
  `${trip.registrationNumber || 'Trip'} · ${
    trip.pickup?.departedAt ? fmtDayTime(trip.pickup.departedAt) : trip.status || ''
  }`;

function emptyText({ search, allTime, filtered }) {
  if (search)
    return {
      title: `No trips match “${search}”`,
      hint: 'Search looks at truck numbers, driver names and pickup / drop places. Try a shorter term or a different spelling.',
    };
  if (!allTime)
    return {
      title: 'No trips in this period',
      hint: filtered
        ? 'Choose “All” in the filters above, or a longer period.'
        : 'No truck left a pickup in this period. Try a longer range.',
    };
  return {
    title: 'No trips in this view',
    hint: filtered
      ? 'Choose “All” in the filters above to see every trip.'
      : 'Trips appear once GPS stops are detected at confirmed pickup places.',
  };
}

/** The trip list itself: one row per run, each opening its trip. */
export default function TripsTable({
  list,
  columns,
  params,
  sorting,
  empty,
  pagination,
  tools,
  toolbarTarget = null,
}) {
  const navigate = useNavigate();
  const items = list.data?.items ?? [];
  const open = (trip) => navigate(tripDetailHref(trip._id, params));
  const { title, hint } = emptyText(empty);
  return (
    <OperationalTable
      pagedChart
      toolbarTarget={toolbarTarget}
      charts={() => [
        {
          title: 'Distance by trip',
          unit: 'km',
          note: 'Trips on the current page. Open trips show distance so far where available.',
          points: items.map((trip) => ({
            id: trip._id,
            label: chartLabel(trip),
            value: trip.measurement?.totalKm,
            details: [
              ['Loaded', trip.measurement?.loadedKm, 'km'],
              ['Empty', trip.measurement?.emptyKm, 'km'],
            ],
            onSelect: () => open(trip),
          })),
        },
      ]}
      className="atx-table"
      columns={columns}
      rows={items}
      columnPrefsKey="gnb.table.autotrips.columns"
      defaultHidden={HIDDEN_BY_DEFAULT}
      paginated
      rowKey={(trip) => trip._id}
      loading={list.loading}
      error={list.error}
      onRetry={list.retry}
      showing={items.length}
      total={list.data?.total ?? 0}
      pagination={pagination}
      toolbarExtra={tools}
      sortBy={sorting.sort?.sortBy ?? null}
      sortOrder={sorting.sort?.order ?? null}
      onSort={sorting.onSort}
      onRowClick={open}
      emptyTitle={title}
      emptyHint={hint}
    />
  );
}
