import { useState } from 'react';
import OpsSectionHead from '../shared/OpsSectionHead';
import LoadPicker from './LoadPicker';
import LoadsGate from './LoadsGate';
import PackChecklistCard from './PackChecklistCard';
import DocumentsCard from './DocumentsCard';
import DocumentUploadDialog from './DocumentUploadDialog';
import EwbCard from './EwbCard';
import EwbActionDialog from './EwbActionDialog';
import PassesCard from './PassesCard';
import PassDialog from './PassDialog';
import useSelectedLoad from './useSelectedLoad';
import '../shared/tripOps.css';

/**
 * The Papers tab: for one load, the document-pack checklist, the papers on
 * file (upload a photo or PDF), its e-way bills (Part-B, extend) and its
 * mineral transit passes (add, edit, verify).
 */
export default function PapersPanel({
  trip,
  loadsApi,
  packsApi,
  canEdit,
  gstOn,
  onChanged,
  onGoLoads,
}) {
  const loads = loadsApi.data?.loads || [];
  const [load, pick] = useSelectedLoad(loads);
  // { kind: 'doc' } | { kind: 'ewb', action, ewb } | { kind: 'pass', pass } | null
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const saved = () => {
    setDialog(null);
    onChanged();
  };
  const tripReg = trip.registrationNumber;
  const gate = <LoadsGate title="Papers" loadsApi={loadsApi} onGoLoads={onGoLoads} />;

  return (
    <div className="tops-panel">
      <OpsSectionHead
        as="h2"
        title="Papers"
        subtitle="Every paper this load needs, what is on file, and the e-way bills and passes that travel with it."
      />
      {!load ? (
        gate
      ) : (
        <>
          <LoadPicker loads={loads} value={load._id} onChange={pick} />
          <div className="tops-grid tops-grid--2">
            <PackChecklistCard
              status={packsApi.data?.[load._id] || null}
              loading={packsApi.loading}
              onRetry={packsApi.refetch}
            />
            <DocumentsCard load={load} canEdit={canEdit} onAdd={() => setDialog({ kind: 'doc' })} />
          </div>
          <EwbCard
            load={load}
            tripReg={tripReg}
            canAct={canEdit && gstOn}
            onAction={(action, ewb) => setDialog({ kind: 'ewb', action, ewb })}
          />
          <PassesCard
            load={load}
            tripReg={tripReg}
            canEdit={canEdit}
            onAdd={() => setDialog({ kind: 'pass', pass: null })}
            onEdit={(pass) => setDialog({ kind: 'pass', pass })}
            onChanged={onChanged}
          />
        </>
      )}
      {dialog?.kind === 'doc' && load ? (
        <DocumentUploadDialog load={load} onClose={close} onSaved={saved} />
      ) : null}
      {dialog?.kind === 'ewb' && load ? (
        <EwbActionDialog
          action={dialog.action}
          load={load}
          ewb={dialog.ewb}
          tripReg={tripReg}
          onClose={close}
          onSaved={saved}
        />
      ) : null}
      {dialog?.kind === 'pass' && load ? (
        <PassDialog
          load={load}
          pass={dialog.pass}
          tripReg={tripReg}
          onClose={close}
          onSaved={saved}
        />
      ) : null}
    </div>
  );
}
