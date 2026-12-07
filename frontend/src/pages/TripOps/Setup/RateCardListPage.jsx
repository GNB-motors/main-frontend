import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsError from '../shared/OpsError';
import OpsPill from '../shared/OpsPill';
import OpsSkeleton from '../shared/OpsSkeleton';
import { rateCardRow } from './setupModel';

const COLUMNS = 7;

/** One keyset page of rate cards as its own <tbody>; the last page offers "Load more". */
export default function RateCardListPage({ cursor, isLast, onMore, onEmpty, refreshKey }) {
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.listRateCards({ limit: 50, ...(cursor ? { cursor } : {}) }, signal),
    [cursor, refreshKey],
    { scopeKey: `rate-cards:${cursor || ''}:${refreshKey}` },
  );
  if (loading && !data) {
    return (
      <tbody>
        <tr>
          <td colSpan={COLUMNS}>
            <OpsSkeleton rows={3} />
          </td>
        </tr>
      </tbody>
    );
  }
  if (error) {
    return (
      <tbody>
        <tr>
          <td colSpan={COLUMNS}>
            <OpsError error={error} onRetry={refetch} />
          </td>
        </tr>
      </tbody>
    );
  }
  const rows = (data?.items || []).map(rateCardRow);
  if (!cursor && !rows.length) return onEmpty;
  return (
    <tbody>
      {rows.map((row) => (
        <tr key={row.id}>
          <td title={row.payer}>{row.payer}</td>
          <td>{row.material}</td>
          <td className="is-secondary">{row.lane}</td>
          <td className="is-num">{row.rate}</td>
          <td className={row.billOnDefault ? 'is-secondary' : undefined}>{row.billOn}</td>
          <td className="is-secondary">{row.effective}</td>
          <td>
            <OpsPill small tone={row.active ? 'neutral' : 'warn'}>
              {row.status}
            </OpsPill>
          </td>
        </tr>
      ))}
      {isLast && data?.nextCursor ? (
        <tr>
          <td colSpan={COLUMNS} className="tsx-more" aria-label="More rate cards">
            <button
              type="button"
              className="tops-btn tops-btn--sm"
              onClick={() => onMore(data.nextCursor)}
            >
              Load more
            </button>
          </td>
        </tr>
      ) : null}
    </tbody>
  );
}
