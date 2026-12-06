import { useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsEmpty from '../../TripOps/shared/OpsEmpty';
import OpsError from '../../TripOps/shared/OpsError';
import OpsNote from '../../TripOps/shared/OpsNote';
import { tripOpsOn } from '../../TripOps/shared/tripOpsAccess';
import { Card, Skeleton } from '../settingsAtoms';
import { registrationsFrom } from './gstRegistrations';
import useBranchGstSettings from './useBranchGstSettings';
import GstRegistrationsTable from './GstRegistrationsTable';
import GstRegistrationSheet from './GstRegistrationSheet';
import PaperAlertsCard from './PaperAlertsCard';
import '../../TripOps/shared/tripOps.css';
import './locationGst.css';

function namesOf(list) {
  const names = list.map((b) => b.name);
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * Settings › Locations › GST (handoff doc §3.7, decisions A1, A11; owner ask
 * 29 Nov): set up at the business level. One GST registration — GSTIN plus
 * e-way bill portal login — usually covers every location, so the first one
 * starts assigned to all of them; Assign moves a location that is registered
 * separately to its own registration.
 */
export default function LocationsGstCard({ branches, loading, canManage, onChanged }) {
  const [sheet, setSheet] = useState(null); // null | { mode: 'new' } | { mode: 'edit' | 'assign', reg }
  const settings = useBranchGstSettings(branches, { enabled: canManage && !loading });
  const status = useApi((signal) => TripOpsService.gstBranches(signal), [], {
    enabled: canManage && tripOpsOn('gstIntegration'),
    scopeKey: 'gst-branches',
  });
  if (!canManage) return null;

  const liveById = new Map((status.data?.branches || []).map((b) => [String(b._id), b]));
  const { registrations, unassigned } = registrationsFrom(branches, settings.data?.byId);
  const failed = branches.filter((b) => (settings.data?.failed || []).includes(String(b._id)));
  const refresh = () => {
    settings.refetch();
    status.refetch();
    onChanged?.();
  };
  const reading = loading || (settings.loading && !settings.data);

  return (
    <>
      <Card
        className="lgst-card"
        title="GST and e-way bills"
        aside={
          !reading && registrations.length ? (
            <button type="button" className="stx-btn" onClick={() => setSheet({ mode: 'new' })}>
              Add GST registration
            </button>
          ) : null
        }
        foot="Customers create e-way bills; you receive the ones that name one of your GSTINs as transporter. One GST registration usually covers every location."
        flush
      >
        {reading ? (
          <Skeleton rows={2} />
        ) : !branches.length ? (
          <div className="lgst-pad">
            <OpsEmpty compact title="No location yet">
              Add a location first, then its GST registration.
            </OpsEmpty>
          </div>
        ) : settings.error ? (
          <div className="lgst-pad">
            <OpsError error={settings.error} onRetry={settings.refetch} />
          </div>
        ) : !registrations.length ? (
          <div className="lgst-pad">
            <OpsEmpty
              variant="page"
              compact
              title="No GST registration yet"
              action={
                <button
                  type="button"
                  className="tops-btn tops-btn--primary tops-btn--sm"
                  onClick={() => setSheet({ mode: 'new' })}
                >
                  Set up GST
                </button>
              }
            >
              One GSTIN usually covers the whole business, so it starts assigned to every location.
              A location registered separately can get its own GSTIN later.
            </OpsEmpty>
          </div>
        ) : (
          <>
            <GstRegistrationsTable
              registrations={registrations}
              branches={branches}
              liveById={liveById}
              onAssign={(reg) => setSheet({ mode: 'assign', reg })}
              onEdit={(reg) => setSheet({ mode: 'edit', reg })}
            />
            {unassigned.length ? (
              <div className="lgst-pad">
                <OpsNote tone="warn">
                  {namesOf(unassigned)} {unassigned.length === 1 ? 'has' : 'have'} no GST
                  registration, so no e-way bills are pulled for{' '}
                  {unassigned.length === 1 ? 'it' : 'them'}. Use Assign to add{' '}
                  {unassigned.length === 1 ? 'it' : 'them'}.
                </OpsNote>
              </div>
            ) : null}
          </>
        )}
        {failed.length ? (
          <div className="lgst-pad">
            <OpsNote tone="bad">
              The GST settings of {namesOf(failed)} could not be read, so{' '}
              {failed.length === 1 ? 'it is' : 'they are'} left out above.
            </OpsNote>
          </div>
        ) : null}
      </Card>
      <PaperAlertsCard />
      {sheet ? (
        <GstRegistrationSheet
          mode={sheet.mode}
          registration={sheet.reg || null}
          branches={branches}
          registrations={registrations}
          unassigned={unassigned}
          onClose={() => setSheet(null)}
          onSaved={refresh}
        />
      ) : null}
    </>
  );
}
