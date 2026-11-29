import { Link } from 'react-router-dom';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { costRow } from './costsModel';

const COLUMNS = 8;
const PAGE_SIZE = 50;

/**
 * One keyset page of the cost list, as its own <tbody>. The last page offers
 * "Load more", which adds the next page below instead of replacing this one.
 */
export default function CostListPage({ params, cursor, isLast, onMore, onEmpty }) {
  const { data, loading, error, refetch } = useApi(
    (signal) =>
      TripOpsService.listCosts(
        { ...params, limit: PAGE_SIZE, ...(cursor ? { cursor } : {}) },
        signal,
      ),
    [JSON.stringify(params), cursor],
    { scopeKey: `costs:${JSON.stringify(params)}:${cursor || ''}` },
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
  const rows = (data?.items || []).map(costRow);
  if (!cursor && !rows.length) return onEmpty;
  return (
    <tbody>
      {rows.map((row) => (
        <tr key={row.id}>
          <td className="is-secondary">{row.date}</td>
          <td title={row.title}>{row.title}</td>
          <td className="is-secondary">{row.head}</td>
          <td className="tops-mono">{row.truck}</td>
          <td>
            {row.tripHref ? (
              <Link className="tops-link" to={row.tripHref}>
                {row.tripText} →
              </Link>
            ) : (
              <span className="tops-chip">{row.tripText}</span>
            )}
          </td>
          <td className="is-secondary">{row.payment}</td>
          <td className="is-secondary">{row.paidBy}</td>
          <td className={`is-num${row.refund ? ' tcx-refund' : ''}`}>{row.amount}</td>
        </tr>
      ))}
      {isLast && data?.nextCursor ? (
        <tr>
          <td colSpan={COLUMNS} className="tcx-more" aria-label="More costs">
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
