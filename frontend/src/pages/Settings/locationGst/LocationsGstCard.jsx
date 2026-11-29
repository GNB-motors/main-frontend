import { useState } from 'react';
import { Landmark } from 'lucide-react';
import { useFeatureFlags } from '../../../contexts/FeatureFlagsContext.jsx';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsPill from '../../TripOps/shared/OpsPill';
import { setupState, syncState } from '../../TripOps/EwayBills/gstStatus';
import { Card, Skeleton } from '../settingsAtoms';
import LocationGstDialog from './LocationGstDialog';
import '../../TripOps/shared/tripOps.css';
import './locationGst.css';

/**
 * Settings › Locations › GST (handoff doc §3.7, decisions A1, A11): each
 * branch's GSTIN and e-way bill portal login, edited per branch. With the GST
 * integration on, each row also shows the live setup and pull state [48].
 */
export default function LocationsGstCard({ branches, loading, canManage, onChanged }) {
  const { isEnabled } = useFeatureFlags();
  const gstOn = isEnabled('gstIntegration');
  const [dialog, setDialog] = useState(null); // null | { kind: 'gst', branch }
  const status = useApi((signal) => TripOpsService.gstBranches(signal), [], {
    enabled: gstOn && canManage,
    scopeKey: 'gst-branches',
  });
  if (!canManage) return null;
  const byId = new Map((status.data?.branches || []).map((b) => [String(b._id), b]));

  return (
    <>
      <Card
        title="GST and e-way bills"
        foot="Customers create e-way bills; you only receive the ones that name a branch GSTIN as transporter. Passwords are stored encrypted and never shown again."
        flush
      >
        {loading ? (
          <Skeleton rows={2} />
        ) : !branches.length ? (
          <div className="stx-empty">
            <p className="stx-empty-hint">Add a location first, then its GSTIN.</p>
          </div>
        ) : (
          <ul className="stx-rows">
            {branches.map((b) => {
              const live = byId.get(String(b._id));
              const gstin = live?.gstin || b.gstin || null;
              const setup = live ? setupState(live.setup) : null;
              const pull = live ? syncState(live.sync) : null;
              return (
                <li key={b._id} className="stx-row">
                  <span className="stx-row-icon" aria-hidden="true">
                    <Landmark size={16} />
                  </span>
                  <div className="stx-row-main">
                    <div className="stx-row-title">
                      <span className="stx-row-name">{b.name}</span>
                    </div>
                    <p className="stx-row-sub">
                      {gstin ? <span className="lgst-gstin">{gstin}</span> : 'No GSTIN on record'}
                    </p>
                    {setup ? (
                      <div className="lgst-pills">
                        <OpsPill tone={setup.tone} small>
                          {setup.text}
                        </OpsPill>
                        <OpsPill tone={pull.tone} small>
                          {pull.text}
                        </OpsPill>
                      </div>
                    ) : null}
                  </div>
                  <div className="stx-row-actions">
                    <button
                      type="button"
                      className="stx-btn"
                      aria-label={`${gstin ? 'Edit' : 'Set up'} GST for ${b.name}`}
                      onClick={() => setDialog({ kind: 'gst', branch: b })}
                    >
                      {gstin ? 'Edit GST' : 'Set up GST'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {dialog?.kind === 'gst' ? (
        <LocationGstDialog
          branch={dialog.branch}
          gstOn={gstOn}
          onClose={() => setDialog(null)}
          onSaved={() => {
            status.refetch();
            onChanged?.();
          }}
        />
      ) : null}
    </>
  );
}
