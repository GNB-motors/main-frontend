import { useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsPill from '../shared/OpsPill';
import OpsSkeleton from '../shared/OpsSkeleton';
import DocumentPackDialog from './DocumentPackDialog';
import { packRow } from './setupModel';
import './tripOpsSetup.css';

function Papers({ names }) {
  if (!names.length) return <span className="tops-chip">None</span>;
  return (
    <span className="tsx-papers">
      {names.map((name) => (
        <OpsPill key={name} small>
          {name}
        </OpsPill>
      ))}
    </span>
  );
}

/**
 * Document packs (handoff rows 30–31): the papers needed per material family ×
 * state × freight payer. Starting packs are labelled "Default" until the org
 * saves its own.
 */
export default function DocumentPacksTab() {
  const [dialog, setDialog] = useState(null);
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.documentPacks(signal),
    [],
    {
      scopeKey: 'document-packs',
    },
  );
  const packs = data?.packs || [];
  let body;
  if (loading && !data) {
    body = (
      <div className="tsx-card-state">
        <OpsSkeleton rows={4} />
      </div>
    );
  } else if (error) {
    body = (
      <div className="tsx-card-state">
        <OpsError error={error} onRetry={refetch} />
      </div>
    );
  } else if (!packs.length) {
    body = (
      <div className="tsx-card-state">
        <OpsEmpty title="No document packs yet">Add the papers a kind of load needs.</OpsEmpty>
      </div>
    );
  } else {
    body = (
      <div className="tops-table-wrap">
        <table className="tops-table tsx-table">
          <thead>
            <tr>
              <th scope="col">Pack</th>
              <th scope="col">Before gate-out</th>
              <th scope="col">At delivery</th>
              <th scope="col">Source</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {packs.map((pack) => {
              const row = packRow(pack);
              return (
                <tr key={row.key}>
                  <td className="tsx-wrap">
                    {row.name}
                    <small className="block tops-field-hint">{row.scope}</small>
                  </td>
                  <td className="tsx-wrap">
                    <Papers names={row.before} />
                  </td>
                  <td className="tsx-wrap">
                    <Papers names={row.atDelivery} />
                  </td>
                  <td>
                    {row.isDefault ? (
                      <OpsPill small>Default</OpsPill>
                    ) : (
                      <OpsPill small tone="info">
                        Your pack
                      </OpsPill>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="tops-link"
                      onClick={() => setDialog({ kind: 'edit', pack })}
                    >
                      {row.isDefault ? 'Make it yours →' : 'Edit →'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <div className="tops-panel">
      <OpsCard
        flush
        title="Document packs"
        count={packs.length || null}
        subtitle="A missing paper shows as a warning on the load while there is still time to get it."
        actions={
          <button
            type="button"
            className="tops-btn tops-btn--primary tops-btn--sm"
            onClick={() => setDialog({ kind: 'new' })}
            disabled={Boolean(error)}
          >
            New pack
          </button>
        }
      >
        {body}
      </OpsCard>
      {dialog ? (
        <DocumentPackDialog
          packs={packs}
          editing={dialog.kind === 'edit' ? dialog.pack : null}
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
