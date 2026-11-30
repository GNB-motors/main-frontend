import { useState } from 'react';
import { Link } from 'react-router-dom';
import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import OpsNote from '../shared/OpsNote';
import RateCardListPage from './RateCardListPage';
import RateCardDialog from './RateCardDialog';
import RateResolveCard from './RateResolveCard';

/**
 * Rate cards (handoff rows 12–14): per-tonne (and other unit) rates by freight
 * payer, material and lane, versioned by date. The same store as ERP Rate
 * Master, so an ERP org sees the same rates in both places.
 */
export default function RateCardsTab() {
  const [dialog, setDialog] = useState(null);
  const [list, setList] = useState({ cursors: [null], refreshKey: 0 });
  const empty = (
    <tbody>
      <tr>
        <td colSpan={7} aria-label="No rate cards">
          <OpsEmpty
            variant="page"
            title="No rate cards yet"
            action={
              <button
                type="button"
                className="tops-btn tops-btn--primary"
                onClick={() => setDialog({ kind: 'new' })}
              >
                Add a rate card
              </button>
            }
          >
            A load’s freight is worked out from the rate card of its freight payer. Without one, the
            rate is entered on the load by hand.
          </OpsEmpty>
        </td>
      </tr>
    </tbody>
  );
  return (
    <div className="tops-panel">
      <OpsCard
        flush
        title="Rate cards"
        subtitle="The most specific card wins: freight payer + material + lane, then payer + material, then payer alone."
        actions={
          <button
            type="button"
            className="tops-btn tops-btn--primary tops-btn--sm"
            onClick={() => setDialog({ kind: 'new' })}
          >
            New rate card
          </button>
        }
      >
        <div className="tops-table-wrap">
          <table className="tops-table">
            <thead>
              <tr>
                <th scope="col">Freight payer</th>
                <th scope="col">Material</th>
                <th scope="col">Lane</th>
                <th scope="col" className="is-num">
                  Rate
                </th>
                <th scope="col">Bill on</th>
                <th scope="col">In force</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            {list.cursors.map((cursor, index) => (
              <RateCardListPage
                key={`${cursor || 'first'}:${list.refreshKey}`}
                cursor={cursor}
                refreshKey={list.refreshKey}
                isLast={index === list.cursors.length - 1}
                onEmpty={empty}
                onMore={(next) =>
                  setList((state) =>
                    state.cursors.includes(next)
                      ? state
                      : { ...state, cursors: [...state.cursors, next] },
                  )
                }
              />
            ))}
          </table>
        </div>
      </OpsCard>
      <RateResolveCard />
      <OpsNote>
        <p>
          Rate cards share one store with ERP{' '}
          <Link className="tops-link" to="/erp/rates">
            Rate Master
          </Link>
          . A new card closes the one it replaces from its start date, so a load billed earlier
          keeps the rate it was billed at.
        </p>
      </OpsNote>
      {dialog?.kind === 'new' ? (
        <RateCardDialog
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setList((state) => ({ cursors: [null], refreshKey: state.refreshKey + 1 }));
          }}
        />
      ) : null}
    </div>
  );
}
