import OpsTable from '../shared/OpsTable';
import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import { useApi } from '../../../hooks/useApi';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsPill from '../shared/OpsPill';
import OpsSkeleton from '../shared/OpsSkeleton';
import { opsErrorMessage } from '../shared/opsErrors';
import TagDialog from './TagDialog';
import { TAG_DOMAINS, tagTree } from './setupModel';
import './tripOpsSetup.css';

/** Each row keeps its own Idempotency-Key. */
const byId = { scopeOf: (payload) => payload.id };

/**
 * Tags (handoff rows 1–3, decision A10): the tag tree per domain. System tags
 * can be hidden or renamed for this org only; nothing is ever deleted — a tag
 * in use is hidden.
 */
export default function TagsTab() {
  const [domain, setDomain] = useState('COST');
  const [showHidden, setShowHidden] = useState(false);
  const [dialog, setDialog] = useState(null);
  const toggleId = useId();
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.listTags({ domain, includeHidden: true }, signal),
    [domain],
    { scopeKey: `tags-setup:${domain}` },
  );
  const hide = useOpsMutation((body, opts) => TripOpsService.updateTag(body, opts), byId);

  const setHidden = async (tag, hidden) => {
    try {
      await hide.mutate({ id: tag._id, hidden, ...(tag.system ? {} : { rev: tag.rev ?? 0 }) });
      toast.success(hidden ? `${tag.label} hidden` : `${tag.label} shown again`);
      refetch();
    } catch (err) {
      toast.error(opsErrorMessage(err));
      refetch();
    }
  };

  const rows = tagTree(data?.tags || []).filter((tag) => showHidden || !tag.hidden);
  const hiddenCount = (data?.tags || []).filter((t) => t.hidden).length;
  const domainLabel = TAG_DOMAINS.find((d) => d.id === domain)?.label;

  let body;
  if (loading && !data) {
    body = (
      <div className="tsx-card-state">
        <OpsSkeleton rows={6} />
      </div>
    );
  } else if (error) {
    body = (
      <div className="tsx-card-state">
        <OpsError error={error} onRetry={refetch} />
      </div>
    );
  } else if (!rows.length) {
    body = (
      <div className="tsx-card-state">
        <OpsEmpty title={`No ${domainLabel?.toLowerCase()} yet`}>
          Add the first one for your organisation.
        </OpsEmpty>
      </div>
    );
  } else {
    body = (
      <OpsTable
        columns={[
          { key: 'column0', label: 'Tag' },
          { key: 'column1', label: 'Kind' },
          { key: 'column2', label: 'Actions' },
        ]}
        body={
          <>
            <tbody>
              {rows.map((tag) => (
                <tr key={tag._id}>
                  <td className={`tsx-indent-${Math.min(3, tag.depth)}`}>
                    <span className={`tsx-tag-name${tag.hidden ? ' is-hidden' : ''}`}>
                      {tag.label}
                      {tag.hidden ? <OpsPill small>Hidden</OpsPill> : null}
                    </span>
                  </td>
                  <td>
                    {tag.system ? (
                      <OpsPill small>System</OpsPill>
                    ) : (
                      <OpsPill small tone="info">
                        Yours
                      </OpsPill>
                    )}
                  </td>
                  <td>
                    <span className="tsx-row-actions">
                      {tag.canAddChild ? (
                        <button
                          type="button"
                          className="tops-link"
                          onClick={() => setDialog({ kind: 'add', domain, parent: tag })}
                        >
                          Add sub-tag
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="tops-link"
                        onClick={() => setDialog({ kind: 'rename', tag })}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="tops-link"
                        disabled={hide.loading}
                        onClick={() => setHidden(tag, !tag.hidden)}
                      >
                        {tag.hidden ? 'Show' : 'Hide'}
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </>
        }
      />
    );
  }

  return (
    <div className="tops-panel">
      <OpsCard
        flush
        title="Tags"
        subtitle="A tag in use is hidden, never deleted. System tags change for your organisation only."
        actions={
          <button
            type="button"
            className="tops-btn tops-btn--primary tops-btn--sm"
            onClick={() => setDialog({ kind: 'add', domain, parent: null })}
          >
            Add tag
          </button>
        }
      >
        <div className="tsx-toolbar">
          <div className="tops-segment" role="group" aria-label="Tag kind">
            {TAG_DOMAINS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={domain === option.id}
                onClick={() => setDomain(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <label className="tsx-toggle" htmlFor={toggleId}>
            <input
              id={toggleId}
              aria-label="Show hidden tags"
              type="checkbox"
              checked={showHidden}
              onChange={(event) => setShowHidden(event.target.checked)}
            />
            Show hidden{hiddenCount ? ` (${hiddenCount})` : ''}
          </label>
        </div>
        {body}
      </OpsCard>
      {dialog ? (
        <TagDialog
          mode={dialog}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refetch();
          }}
        />
      ) : null}
    </div>
  );
}
