import { useState } from 'react';
import OpsSectionHead from '../shared/OpsSectionHead';
import CostsListCard from './CostsListCard';
import CostDialog from './CostDialog';
import PnlCard from './PnlCard';
import PnlStats from './PnlStats';
import '../shared/tripOps.css';

/**
 * The Costs & P&L tab: costs added on this trip, and the trip P&L with every
 * line's basis. The same cost rows show in the fleet-wide Costs page and in
 * the Khata ledger (handoff decision D5).
 */
export default function CostsPanel({ tripKey, pnlApi, canEdit, onChanged }) {
  // { kind: 'add' } | { kind: 'edit', cost } | null
  const [dialog, setDialog] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const changed = () => {
    setRefreshKey((n) => n + 1);
    onChanged();
  };
  const saved = () => {
    setDialog(null);
    changed();
  };
  return (
    <div className="tops-panel">
      <OpsSectionHead
        as="h2"
        title="Costs & P&L"
        subtitle="What this trip spent, what it earned, and how sure each number is."
        actions={
          canEdit ? (
            <button
              type="button"
              className="tops-btn tops-btn--primary"
              onClick={() => setDialog({ kind: 'add' })}
            >
              Add cost
            </button>
          ) : null
        }
      />
      {/* One tab, stacked top-to-bottom: the totals (did the trip earn?) as
          stat cards, the full P&L statement broken down by head, then the
          itemised 'all costs' the statement is built from. The P&L is derived
          from the costs, so keeping them together — not in separate tabs —
          shows that link. */}
      <PnlStats pnlApi={pnlApi} />
      <PnlCard pnlApi={pnlApi} tripKey={tripKey} />
      <CostsListCard
        tripKey={tripKey}
        canEdit={canEdit}
        refreshKey={refreshKey}
        onAdd={() => setDialog({ kind: 'add' })}
        onEdit={(cost) => setDialog({ kind: 'edit', cost })}
        onChanged={changed}
      />
      {dialog ? (
        <CostDialog
          tripKey={tripKey}
          cost={dialog.kind === 'edit' ? dialog.cost : null}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      ) : null}
    </div>
  );
}
