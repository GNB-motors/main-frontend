import { useState } from 'react';
import { useActiveBranch } from '../../../contexts/BranchContext.jsx';
import OpsSectionHead from '../shared/OpsSectionHead';
import OpsScopePill from '../shared/OpsScopePill';
import OpsTabs from '../shared/OpsTabs';
import useUrlTab from '../shared/useUrlTab';
import { tripOpsOn } from '../shared/tripOpsAccess';
import BranchStrip from './BranchStrip';
import EwbListPanel from './EwbListPanel';
import UnlinkedLoadsPanel from './UnlinkedLoadsPanel';
import PassesPanel from './PassesPanel';
import '../shared/tripOps.css';
import './ewb.css';

/**
 * Fleet › Trip Operations › E-way Bills (handoff doc §3.3, decisions A2, D3).
 *
 * Customers create e-way bills; we receive the ones that name a branch GSTIN
 * as transporter (A3, no create screen). The view follows the header's
 * location switcher (A2):
 *  - Enterprise view (All locations): every branch the user may see in the
 *    strip, bills from all of them, and a card filters the list to one branch.
 *  - Branch view (a location selected): only that branch's card and its bills.
 *    The switcher, not this page, changes the branch.
 * The source branch and transporter GSTIN stay on every row in both views: a
 * GSTIN shared by two branches means a bill may have been pulled via the other.
 */
export default function EwayBillsPage() {
  const { activeBranch, branches } = useActiveBranch();
  const gst = tripOpsOn('gstIntegration');
  const loads = tripOpsOn('tripLoads');
  const tabs = [
    gst ? { id: 'bills', label: 'E-way bills' } : null,
    loads ? { id: 'unlinked', label: 'Unlinked loads' } : null,
    loads ? { id: 'passes', label: 'Passes' } : null,
  ].filter(Boolean);
  const [active, setActive] = useUrlTab(tabs.map((t) => t.id));
  const [pickedBranchId, setPickedBranchId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const branchView = Boolean(activeBranch);
  const branchId = branchView ? activeBranch._id : pickedBranchId;
  const branchName = branchView
    ? activeBranch.name
    : pickedBranchId
      ? (branches || []).find((b) => String(b._id) === String(pickedBranchId))?.name ||
        'this branch'
      : null;

  return (
    <div className="tops-page ewb-page">
      <OpsSectionHead
        title="E-way bills"
        pill={<OpsScopePill />}
        subtitle={
          branchView
            ? `Bills that name ${activeBranch.name}’s GSTIN as transporter, its loads still waiting for a trip, and its transit passes.`
            : 'Bills your customers created for any of your branch GSTINs, loads still waiting for a trip, and transit passes, across every location.'
        }
      />
      {gst ? (
        <BranchStrip
          onlyBranchId={branchView ? activeBranch._id : null}
          selectedId={branchView ? null : pickedBranchId}
          onSelect={
            branchView
              ? null
              : (id) => {
                  setPickedBranchId(id);
                  if (id && active !== 'bills') setActive('bills');
                }
          }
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
          onClearBranch={branchView ? null : () => setPickedBranchId(null)}
        />
      ) : null}
      {active === 'unlinked' && loads ? <UnlinkedLoadsPanel /> : null}
      {active === 'passes' && loads ? <PassesPanel /> : null}
    </div>
  );
}
