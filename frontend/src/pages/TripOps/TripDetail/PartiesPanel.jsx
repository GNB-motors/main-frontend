import { useState } from 'react';
import OpsSectionHead from '../shared/OpsSectionHead';
import LoadPicker from './LoadPicker';
import LoadsGate from './LoadsGate';
import PartiesCard from './PartiesCard';
import PartiesDialog from './PartiesDialog';
import AuthorisationsCard from './AuthorisationsCard';
import AuthorisationsDialog from './AuthorisationsDialog';
import GateTimelineCard from './GateTimelineCard';
import useSelectedLoad from './useSelectedLoad';
import '../shared/tripOps.css';

/**
 * The Parties & gate tab: who is who on a load (and who pays us), the truck's
 * authorisations at the seller's site, and its gate timeline there.
 */
export default function PartiesPanel({ trip, loadsApi, canEdit, onChanged, onGoLoads }) {
  const loads = loadsApi.data?.loads || [];
  const [load, pick] = useSelectedLoad(loads);
  // { kind: 'parties' } | { kind: 'auth' } | null
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const saved = () => {
    setDialog(null);
    onChanged();
  };
  const arriveBy = trip.drop?.arrivedAt || null;

  return (
    <div className="tops-panel">
      <OpsSectionHead
        as="h2"
        title="Parties & gate"
        subtitle="Who sold, who bought, who pays the freight, and how the truck got in and out of the site."
      />
      {!load ? (
        <LoadsGate title="Parties & gate" loadsApi={loadsApi} onGoLoads={onGoLoads} />
      ) : (
        <>
          <LoadPicker loads={loads} value={load._id} onChange={pick} />
          <div className="tops-grid tops-grid--2">
            <PartiesCard
              load={load}
              canEdit={canEdit}
              onEdit={() => setDialog({ kind: 'parties' })}
            />
            <GateTimelineCard loadId={load._id} />
          </div>
          <AuthorisationsCard
            load={load}
            arriveBy={arriveBy}
            canEdit={canEdit}
            onEdit={() => setDialog({ kind: 'auth' })}
          />
        </>
      )}
      {dialog?.kind === 'parties' && load ? (
        <PartiesDialog load={load} onClose={close} onSaved={saved} />
      ) : null}
      {dialog?.kind === 'auth' && load ? (
        <AuthorisationsDialog load={load} onClose={close} onSaved={saved} />
      ) : null}
    </div>
  );
}
