import { useId, useState } from 'react';
import EntityPicker from '@/components/Erp/EntityPicker';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsError from '../shared/OpsError';
import OpsNote from '../shared/OpsNote';
import OpsRows from '../shared/OpsRows';
import OpsSkeleton from '../shared/OpsSkeleton';
import { dateInput, day, words } from '../shared/opsFormat';
import RouteSelect from './RouteSelect';
import { billOnText, matchedOnText, rateText } from './setupModel';
import './tripOpsSetup.css';

/** "Which rate applies?" (handoff row 14): the card a load would use, and how it matched. */
export default function RateResolveCard() {
  const [draft, setDraft] = useState({ partyId: '', material: '', routeId: '', on: dateInput() });
  const [asked, setAsked] = useState(null);
  const ids = { payer: useId(), material: useId(), route: useId(), on: useId() };
  const { data, loading, error, refetch } = useApi(
    (signal) =>
      TripOpsService.resolveRate(
        {
          partyId: asked.partyId,
          ...(asked.material ? { material: asked.material.toUpperCase() } : {}),
          ...(asked.routeId ? { routeId: asked.routeId } : {}),
          on: new Date(`${asked.on}T12:00:00+05:30`).toISOString(),
        },
        signal,
      ),
    [JSON.stringify(asked)],
    { enabled: Boolean(asked?.partyId), scopeKey: JSON.stringify(asked) },
  );
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  let result = null;
  if (asked && loading && !data) result = <OpsSkeleton rows={3} />;
  else if (asked && error) result = <OpsError error={error} onRetry={refetch} />;
  else if (asked && data?.found) {
    result = (
      <OpsRows
        rows={[
          { label: 'Rate', value: rateText(data.rate, data.unit) },
          { label: 'Matched on', value: matchedOnText(data.matchedOn) },
          { label: 'Bill on', value: billOnText(data.billOn) },
          { label: 'In force from', value: data.effectiveFrom ? day(data.effectiveFrom) : null },
        ]}
      />
    );
  } else if (asked && data) {
    result = (
      <OpsNote tone="warn">
        <p>
          No rate card applies{data.reason ? ` — ${words(data.reason).toLowerCase()}` : ''}. A load
          for this payer takes a rate typed on the load.
        </p>
      </OpsNote>
    );
  }

  return (
    <OpsCard
      title="Which rate applies?"
      subtitle="Check what a new load would be charged before you add it."
    >
      <form
        className="tops-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.partyId) setAsked({ ...draft });
        }}
      >
        <div className="tops-field tops-field--wide">
          <label htmlFor={ids.payer}>Freight payer</label>
          <div id={ids.payer} className="tops-picker">
            <EntityPicker
              type="PARTY"
              value={draft.partyId}
              onChange={(partyId) => set({ partyId })}
            />
          </div>
        </div>
        <div className="tops-field">
          <label htmlFor={ids.material}>Material (optional)</label>
          <input
            id={ids.material}
            aria-label="Material"
            className="tops-input"
            value={draft.material}
            onChange={(event) => set({ material: event.target.value })}
          />
        </div>
        <div className="tops-field">
          <label htmlFor={ids.route}>Lane (optional)</label>
          <RouteSelect
            id={ids.route}
            value={draft.routeId}
            onChange={(routeId) => set({ routeId })}
          />
        </div>
        <div className="tops-field">
          <label htmlFor={ids.on}>On</label>
          <input
            id={ids.on}
            aria-label="On date"
            type="date"
            className="tops-input"
            value={draft.on}
            onChange={(event) => set({ on: event.target.value })}
          />
        </div>
        <div className="tops-form-actions">
          <button
            type="submit"
            className="tops-btn tops-btn--tinted tops-btn--sm"
            disabled={!draft.partyId}
          >
            Check rate
          </button>
        </div>
      </form>
      {result ? <div className="tsx-result">{result}</div> : null}
    </OpsCard>
  );
}
