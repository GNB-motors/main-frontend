import { OperationalView } from '@/components/operationalCharts/OperationalView';
import { useEffect, useMemo, useState } from 'react';
import EnterprisePagination from '../../../components/ui/EnterprisePagination';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { ago } from '../shared/opsFormat';
import DowntimeBoardRow from './DowntimeBoardRow';
import { causeText, hoursDown, sortBoard, stageText, waitingFor } from './downtimeModel';

/**
 * The board (GET /downtime/open): which truck is down, why, where, how long,
 * what it waits for, and the loss so far — ticking from `now`, nothing written.
 * Sorted by time down until the loss maths lands (handoff §3.4).
 */
const PAGE_SIZE_OPTIONS = [25, 50, 100];

export default function DowntimeBoard({ data, loading, error, refetch, now, search = '', onOpen }) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const items = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const sorted = sortBoard(data?.items || [], now);
    if (!query) return sorted;
    return sorted.filter((episode) => {
      const wait = waitingFor(episode);
      return [
        episode.registrationNumber,
        causeText(episode),
        episode.place?.name,
        stageText(episode.currentStage),
        wait?.reason,
        episode.kind,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase().includes(query));
    });
  }, [data?.items, now, search]);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const visibleItems = items.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => setPage(1), [search]);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  return (
    <OpsCard
      flush
      title="Open episodes"
      count={
        data
          ? search.trim()
            ? `${items.length} of ${data.items?.length ?? 0}`
            : items.length
          : null
      }
      subtitle={
        data?.asOf
          ? `Longest down first · loss uses each truck’s own earning per day · updated ${ago(data.asOf)}`
          : 'Longest down first · loss uses each truck’s own earning per day'
      }
    >
      {loading && !data ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsSkeleton rows={5} />
        </div>
      ) : error ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsError error={error} onRetry={refetch} />
        </div>
      ) : !items.length ? (
        <div style={{ padding: '0 20px 20px' }}>
          <OpsEmpty
            variant="page"
            title={
              search.trim() ? 'No open episodes match this search' : 'No truck is down right now'
            }
          >
            {search.trim()
              ? 'Try a truck number, cause, workshop, stage or waiting reason.'
              : 'Episodes open from an SOS breakdown, a workshop stop or a truck set to maintenance. Open one by hand when you know a truck is off the road.'}
          </OpsEmpty>
        </div>
      ) : (
        <OperationalView
          charts={() => [
            {
              title: 'Time off the road by truck',
              unit: 'h',
              positiveTone: 'bad',
              points: items.map((episode) => ({
                id: episode._id,
                label: episode.registrationNumber,
                value: hoursDown(episode, now),
                details: [
                  ['Cause', causeText(episode)],
                  ['Current stage', stageText(episode.currentStage)],
                ],
                onSelect: () => onOpen(episode._id),
              })),
            },
          ]}
        >
          <div className="tops-table-wrap">
            <table className="tops-table">
              <thead>
                <tr>
                  <th>Truck</th>
                  <th>Cause · place</th>
                  <th className="is-num">Time down</th>
                  <th>Stage</th>
                  <th>Promised ready</th>
                  <th className="is-num">Loss so far</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((episode) => (
                  <DowntimeBoardRow key={episode._id} episode={episode} now={now} onOpen={onOpen} />
                ))}
              </tbody>
            </table>
          </div>
          <EnterprisePagination
            page={page}
            totalPages={totalPages}
            totalItems={items.length}
            pageSize={pageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </OperationalView>
      )}
    </OpsCard>
  );
}
