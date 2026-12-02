import OpsTable from '../shared/OpsTable';
import { useDeferredValue, useState } from 'react';
import { toast } from 'react-toastify';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsUnavailable from '../shared/OpsUnavailable';
import OpsError from '../shared/OpsError';
import OpsSkeleton from '../shared/OpsSkeleton';
import { isNotFound, opsErrorMessage } from '../shared/opsErrors';
import { STATUS_FILTERS, statusParam } from './ewbModel';
import useKeysetPages from './useKeysetPages';
import EwbRow from './EwbRow';
import AttachEwbDialog from './AttachEwbDialog';
import IgnoreEwbDialog from './IgnoreEwbDialog';
import LoadMoreFoot from './LoadMoreFoot';
import './ewb.css';

/** Each row keeps its own Idempotency-Key. */
const byId = { scopeOf: (payload) => payload.id };

const EMPTY = {
  review: [
    'No e-way bill needs review',
    'Bills arrive when a customer names one of your branch GSTINs as transporter. Use Sync now on a branch above to pull today’s.',
  ],
  linked: ['No linked e-way bills yet', 'Bills you attach to a trip show here.'],
  ignored: ['Nothing ignored', 'Bills you ignore show here, with the reason.'],
  all: ['No e-way bills received yet', 'Set up a branch GSTIN and portal login, then pull.'],
};

/**
 * E-way bills received for the user's branches [15], filterable by branch and
 * status, with Attach [16] and Ignore [17]. Rows update in place after an action.
 */
export default function EwbListPanel({ branchId, branchName, refreshKey, onClearBranch }) {
  const [filter, setFilter] = useState('review');
  const [query, setQuery] = useState('');
  const q = useDeferredValue(query.trim());
  const [dialog, setDialog] = useState(null); // null | { kind: 'attach', ewb } | { kind: 'ignore', ewb }
  const scopeKey = `ewbs:${filter}:${branchId || 'all'}:${q}:${refreshKey}`;
  const list = useKeysetPages(
    (params, signal) =>
      TripOpsService.listEwbs(
        {
          status: statusParam(filter),
          branchId: branchId || undefined,
          q: q || undefined,
          limit: 50,
          ...params,
        },
        signal,
      ),
    [filter, branchId, q, refreshKey],
    scopeKey,
  );
  const attach = useOpsMutation((payload, opts) => TripOpsService.attachEwb(payload, opts), byId);
  const ignore = useOpsMutation((payload, opts) => TripOpsService.ignoreEwb(payload, opts), byId);
  const busy = attach.loading || ignore.loading;

  const afterAction = (ewb, updated, message) => {
    toast.success(message);
    // On the review tab a handled bill leaves the list; elsewhere it updates in place.
    list.patch(ewb._id, filter === 'review' ? null : updated || {});
    setDialog(null);
  };
  const doAttach = async (ewb, tripKey) => {
    try {
      const res = await attach.mutate({ id: ewb._id, tripKey });
      afterAction(
        ewb,
        res?.ewb || { matchStatus: 'LINKED' },
        `E-way bill ${ewb.ewbNumber} attached`,
      );
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  };
  const doIgnore = async (ewb, reason) => {
    try {
      const res = await ignore.mutate({ id: ewb._id, ...(reason ? { reason } : {}) });
      afterAction(
        ewb,
        res?.ewb || { matchStatus: 'IGNORED' },
        `E-way bill ${ewb.ewbNumber} ignored`,
      );
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  };

  const [emptyTitle, emptyHint] = EMPTY[filter];
  return (
    <OpsCard
      flush
      title="E-way bills"
      subtitle={
        branchName
          ? `Bills for ${branchName}’s GSTIN. Every branch that shares that GSTIN sees them.`
          : 'Bills for every branch you can see. The source branch and GSTIN are on each row.'
      }
      actions={
        branchName && onClearBranch ? (
          <button type="button" className="tops-link" onClick={onClearBranch}>
            Show all branches
          </button>
        ) : null
      }
    >
      <div className="ewb-filters">
        <div className="tops-segment" role="group" aria-label="Status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="tops-input"
          aria-label="Search e-way bills"
          placeholder="E-way bill no., vehicle, GSTIN"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {list.loading && !list.loaded ? (
        <div className="ewb-card-body">
          <OpsSkeleton rows={5} />
        </div>
      ) : list.error ? (
        <div className="ewb-card-body">
          {isNotFound(list.error) ? (
            <OpsUnavailable what="E-way bills are" />
          ) : (
            <OpsError error={list.error} onRetry={list.refetch} />
          )}
        </div>
      ) : !list.items.length ? (
        <div className="ewb-card-body">
          <OpsEmpty title={q ? 'No bill matches the search' : emptyTitle}>
            {q ? 'Try the full e-way bill number or the plate.' : emptyHint}
          </OpsEmpty>
        </div>
      ) : (
        <>
          <OpsTable
            columns={[
              { key: 'column0', label: 'E-way bill' },
              { key: 'column1', label: 'Valid' },
              { key: 'column2', label: 'Vehicle' },
              { key: 'column3', label: 'From → to' },
              { key: 'column4', label: 'Branch · GSTIN' },
              { key: 'column5', label: 'Trip' },
              { key: 'column6', label: 'Actions' },
            ]}
            body={
              <>
                <tbody>
                  {list.items.map((ewb) => (
                    <EwbRow
                      key={ewb._id}
                      ewb={ewb}
                      busy={busy}
                      onAttachSuggested={(row) => doAttach(row, row.suggestedTrip.key)}
                      onAttach={(row) => setDialog({ kind: 'attach', ewb: row })}
                      onIgnore={(row) => setDialog({ kind: 'ignore', ewb: row })}
                    />
                  ))}
                </tbody>
              </>
            }
          />
          <LoadMoreFoot
            noun="bills"
            shown={list.items.length}
            hasMore={list.hasMore}
            loadingMore={list.loadingMore}
            error={list.moreError}
            onMore={list.loadMore}
          />
        </>
      )}
      {dialog?.kind === 'attach' ? (
        <AttachEwbDialog
          ewb={dialog.ewb}
          busy={attach.loading}
          onCancel={() => setDialog(null)}
          onConfirm={(tripKey) => doAttach(dialog.ewb, tripKey)}
        />
      ) : null}
      {dialog?.kind === 'ignore' ? (
        <IgnoreEwbDialog
          ewb={dialog.ewb}
          busy={ignore.loading}
          onCancel={() => setDialog(null)}
          onConfirm={(reason) => doIgnore(dialog.ewb, reason)}
        />
      ) : null}
    </OpsCard>
  );
}
