import { useState } from 'react';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsError from '../shared/OpsError';
import OpsNote from '../shared/OpsNote';
import OpsSkeleton from '../shared/OpsSkeleton';
import OpsSectionHead from '../shared/OpsSectionHead';
import { isNotFound } from '../shared/opsErrors';
import LoadCard from './LoadCard';
import LoadFormDialog from './LoadFormDialog';
import PodDialog from './PodDialog';
import loadLabel from './loadLabel';
import '../shared/tripOps.css';

/**
 * The Loads tab: every load this trip carries (GET /trips/:tripKey/loads), add
 * a load (only the truck is needed), edit it, record its POD, or take it off
 * the trip.
 */
export default function LoadsPanel({ trip, tripKey, loadsApi, canEdit, onChanged }) {
  // { kind: 'add' } | { kind: 'edit', load } | { kind: 'pod', load } | null
  const [dialog, setDialog] = useState(null);
  const loads = loadsApi.data?.loads || [];
  const close = () => setDialog(null);
  const saved = () => {
    setDialog(null);
    onChanged();
  };
  const addButton = canEdit ? (
    <button
      type="button"
      className="tops-btn tops-btn--primary"
      onClick={() => setDialog({ kind: 'add' })}
    >
      Add load
    </button>
  ) : null;

  let body;
  if (loadsApi.loading && !loadsApi.data) {
    body = (
      <OpsCard title="Loads">
        <OpsSkeleton rows={3} height={48} />
      </OpsCard>
    );
  } else if (loadsApi.error) {
    body = (
      <OpsCard title="Loads">
        {isNotFound(loadsApi.error) ? (
          <OpsEmpty title="Loads are not switched on for your organisation">
            Ask your GNB contact to turn on trip loads.
          </OpsEmpty>
        ) : (
          <OpsError error={loadsApi.error} onRetry={loadsApi.refetch} />
        )}
      </OpsCard>
    );
  } else if (!loads.length) {
    body = (
      <OpsCard title="Loads">
        <OpsEmpty title="No loads on this trip yet" action={addButton}>
          Add the load this truck carried. Only the truck is needed; the e-way bill, weighment and
          rate can follow.
        </OpsEmpty>
      </OpsCard>
    );
  } else {
    body = loads.map((load) => (
      <LoadCard
        key={load._id}
        load={load}
        label={loadLabel(loads, load)}
        canEdit={canEdit}
        onEdit={(l) => setDialog({ kind: 'edit', load: l })}
        onPod={(l) => setDialog({ kind: 'pod', load: l })}
        onChanged={onChanged}
      />
    ));
  }

  return (
    <div className="tops-panel">
      <OpsSectionHead
        as="h2"
        title="Loads"
        count={loads.length ? loads.length : null}
        subtitle="What this truck carried, how much arrived, and what it earns."
        actions={loads.length ? addButton : null}
      />
      {loadsApi.data?.trip?.superseded ? (
        <OpsNote>This trip was rebuilt since it was first found. Its loads moved with it.</OpsNote>
      ) : null}
      {body}
      {dialog?.kind === 'add' || dialog?.kind === 'edit' ? (
        <LoadFormDialog
          trip={trip}
          tripKey={tripKey}
          load={dialog.kind === 'edit' ? dialog.load : null}
          onClose={close}
          onSaved={saved}
        />
      ) : null}
      {dialog?.kind === 'pod' ? (
        <PodDialog load={dialog.load} onClose={close} onSaved={saved} />
      ) : null}
    </div>
  );
}
