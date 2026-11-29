import { useState } from 'react';
import { useFeatureFlags } from '../../../contexts/FeatureFlagsContext.jsx';
import { useActiveBranch } from '../../../contexts/BranchContext.jsx';
import OpsSectionHead from '../shared/OpsSectionHead';
import OpsTabs from '../shared/OpsTabs';
import OpsSkeleton from '../shared/OpsSkeleton';
import useUrlTab from '../shared/useUrlTab';
import BranchStrip from './BranchStrip';
import EwbListPanel from './EwbListPanel';
import UnlinkedLoadsPanel from './UnlinkedLoadsPanel';
import PassesPanel from './PassesPanel';
import '../shared/tripOps.css';
import './ewb.css';

/**
 * Fleet › Trip Operations › E-way Bills (handoff doc §3.3, decision D3).
 *
 * Customers create e-way bills; we receive the ones that name a branch GSTIN
 * as transporter (A3, no create screen). The branch strip shows each branch
 * registration's setup and pull state; the tabs hold the received bills, the
 * loads that matched no trip, and the transit passes that need a look. The
 * bill tab and strip need gstIntegration; the other two need tripLoads.
 */
export default function EwayBillsPage() {
  const { isEnabled, ready } = useFeatureFlags();
  const { branches } = useActiveBranch();
  const gst = isEnabled('gstIntegration');
  const loads = isEnabled('tripLoads');
  const tabs = [
    gst ? { id: 'bills', label: 'E-way bills' } : null,
    loads ? { id: 'unlinked', label: 'Unlinked loads' } : null,
    loads ? { id: 'passes', label: 'Passes' } : null,
  ].filter(Boolean);
  const [active, setActive] = useUrlTab(tabs.map((t) => t.id));
  const [branchId, setBranchId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const branchName = branchId
    ? (branches || []).find((b) => String(b._id) === String(branchId))?.name || 'this branch'
    : null;

  return (
    <div className="tops-page ewb-page">
      <OpsSectionHead
        title="E-way bills"
        subtitle="Bills your customers created that name one of your branch GSTINs as transporter, loads still waiting for a trip, and transit passes."
      />
      {!ready ? <OpsSkeleton rows={3} height={48} /> : null}
      {ready && gst ? (
        <BranchStrip
          selectedId={branchId}
          onSelect={(id) => {
            setBranchId(id);
            if (id && active !== 'bills') setActive('bills');
          }}
          onSynced={() => setRefreshKey((k) => k + 1)}
        />
      ) : null}
      {tabs.length > 1 ? (
        <OpsTabs tabs={tabs} active={active} onChange={setActive} label="E-way bill views" />
      ) : null}
      {active === 'bills' && gst ? (
        <EwbListPanel
          branchId={branchId}
          branchName={branchName}
          refreshKey={refreshKey}
          onClearBranch={() => setBranchId(null)}
        />
      ) : null}
      {active === 'unlinked' && loads ? <UnlinkedLoadsPanel /> : null}
      {active === 'passes' && loads ? <PassesPanel /> : null}
    </div>
  );
}
