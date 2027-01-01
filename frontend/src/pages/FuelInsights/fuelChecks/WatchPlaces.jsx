import { useLocation, useNavigate } from 'react-router-dom';
import DataTable from '@/components/ui/DataTable';
import { useApi } from '@/hooks/useApi';
import { getWatchPlaces } from '@/services/FuelChecksService';
import { formatIst, formatL } from '@/utils/redesign/format';
import IntelligenceDataState from '../../Intelligence/IntelligenceDataState';

const trucksText = (trucks) =>
  trucks.length > 1 ? `${trucks[0]} +${trucks.length - 1}` : trucks[0] || 'None';

/** Where diesel was lost before: the fleet's own places, with this period's drops. */
export default function WatchPlaces({ from, to, vehicle, driver }) {
  const navigate = useNavigate();
  const location = useLocation();
  const scope = JSON.stringify([from, to, vehicle, driver]);
  const read = useApi((signal) => getWatchPlaces({ from, to, vehicle, driver, signal }), [scope], {
    scopeKey: scope,
  });
  const items = read.data?.items || [];
  const days = read.data?.learnedOverDays;
  const open = (place) =>
    navigate(`/fuel-checks/hotspot/${encodeURIComponent(place.id)}`, {
      state: { backTo: `${location.pathname}${location.search}` },
    });

  const columns = [
    {
      key: 'name',
      label: 'Place',
      render: (place) => (
        <button
          type="button"
          className="fck-truck fck-where"
          title={place.name || undefined}
          onClick={(event) => {
            event.stopPropagation();
            open(place);
          }}
        >
          {place.name || 'Place without a name'}
        </button>
      ),
    },
    {
      key: 'source',
      label: 'Known from',
      render: (place) =>
        place.source === 'MANUAL' ? 'Marked by your team' : 'Earlier fuel losses',
    },
    { key: 'drops', label: 'Drops in this period', align: 'right', render: (p) => p.drops ?? 0 },
    { key: 'litres', label: 'Litres', align: 'right', render: (place) => formatL(place.litres) },
    {
      key: 'trucks',
      label: 'Trucks',
      render: (place) => (
        <span title={(place.trucks || []).join(', ') || undefined}>
          {trucksText(place.trucks || [])}
        </span>
      ),
    },
    {
      key: 'learned',
      label: days ? `Alerts in ${days} days` : 'Earlier alerts',
      align: 'right',
      render: (place) => place.learnedCount ?? 0,
    },
    {
      key: 'last',
      label: 'Last drop',
      align: 'right',
      render: (place) => formatIst(place.lastAt || place.learnedLastAt, { withDate: true }),
    },
  ];

  return (
    <section aria-label="Places to watch" aria-busy={read.loading}>
      <p className="fck-note">
        Places where your trucks lost diesel before. You get an alert when a truck stops at one of
        them.
      </p>
      <IntelligenceDataState
        loading={read.loading && !read.data}
        loadingVariant="table"
        error={read.error}
        what="The list of places"
        onRetry={read.refetch}
      >
        <div className="rpt fck-plain">
          <DataTable
            columns={columns}
            rows={items}
            rowKey={(place) => place.id}
            showing={items.length}
            total={items.length}
            onRowClick={open}
            emptyTitle="No place to watch"
            emptyHint="A place appears here after your trucks lost diesel there more than once."
          />
        </div>
      </IntelligenceDataState>
    </section>
  );
}
