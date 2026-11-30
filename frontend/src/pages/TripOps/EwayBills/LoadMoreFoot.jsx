import { opsErrorMessage } from '../shared/opsErrors';
import './ewb.css';

/** "n shown" on the left, "Load more" on the right of a keyset table. */
export default function LoadMoreFoot({
  shown,
  hasMore,
  loadingMore,
  error,
  onMore,
  noun = 'rows',
}) {
  return (
    <div className="ewb-table-foot">
      <span>
        {shown} {noun} shown{hasMore ? '' : ' · that is all'}
        {error ? ` · ${opsErrorMessage(error)}` : ''}
      </span>
      {hasMore ? (
        <button type="button" className="tops-link" disabled={loadingMore} onClick={onMore}>
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      ) : null}
    </div>
  );
}
