import { useState } from 'react';
import { Check, X, Pencil, Loader2, Undo2 } from 'lucide-react';
import TypeChips from './TypeChips';
// Own styles: Track's place panel renders this without Place Hub's page CSS.
import './placeIntelligence.css';
import { canReopen } from './model/siteSummary.js';
import { aType, effectiveType, suggestion, typeLabel } from './model/siteType.js';

/**
 * The manager's answer, shaped by what we already know:
 *  - the engine has a confident guess → one click "Yes, it's a fuel pump";
 *  - it has none → every type as a chip, no dropdown;
 *  - already answered → change it, or say it is not a place.
 * A declared warehouse is edited as a warehouse, not answered here.
 * Parent keys this by site id, so the open/name state resets per place.
 */
export default function ReviewActions({ site, answer }) {
  const busy = answer.busyId === site._id;
  const hint = suggestion({ site });
  const current = effectiveType(site).type;
  const [picking, setPicking] = useState(!hint && site.status === 'PROPOSED');
  const [name, setName] = useState('');
  const pick = (t) => answer.accept(site, t, name.trim() || undefined);

  if (site.status === 'CONFIRMED' && site.legacy?.vehicleWarehouseId) {
    return (
      <div className="pi-answer">
        <p className="pi-answer-q">This is one of your declared warehouses.</p>
        <p className="pi-note">Change its boundary from the warehouse itself in the Places list.</p>
      </div>
    );
  }

  const question =
    site.status === 'CONFIRMED'
      ? `Confirmed as ${typeLabel(current).toLowerCase()}.`
      : site.status === 'REJECTED'
        ? 'You said this is not a real place.'
        : hint
          ? `Is this ${aType(hint.siteType)}?`
          : 'What is this place?';

  return (
    <div className="pi-answer">
      <p className="pi-answer-q">{question}</p>
      {site.status === 'PROPOSED' ? (
        <form
          className="pi-answer-row"
          style={{ marginBottom: 10, display: 'flex', gap: 8, alignItems: 'center' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (busy || !name.trim()) return;
            pick(hint?.siteType || current || 'OTHER');
          }}
        >
          <input
            className="pi-name"
            style={{ flex: 1, minWidth: 0 }}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Give it a name (optional)"
            aria-label="Place name"
            maxLength={200}
          />
          <button
            type="submit"
            className="pi-btn-yes"
            disabled={busy || !name.trim()}
            style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            Submit
          </button>
        </form>
      ) : null}
      <div className="pi-answer-row">
        {site.status === 'PROPOSED' && hint ? (
          <button
            type="button"
            className="pi-btn-yes"
            disabled={busy}
            onClick={() => pick(hint.siteType)}
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            Yes, it’s {aType(hint.siteType)}
          </button>
        ) : null}
        {site.status !== 'PROPOSED' || hint ? (
          <button
            type="button"
            className="pshell-btn"
            disabled={busy}
            onClick={() => setPicking(!picking)}
            aria-expanded={picking}
          >
            <Pencil size={14} />
            {site.status === 'PROPOSED'
              ? 'Something else'
              : site.status === 'REJECTED'
                ? 'Actually, it is…'
                : 'Change type'}
          </button>
        ) : null}
        {site.status !== 'REJECTED' ? (
          <button
            type="button"
            className="pi-btn-quiet"
            disabled={busy}
            onClick={() => answer.reject(site)}
            title="A GPS blip, a traffic jam or somewhere trucks never really stop"
          >
            <X size={14} /> Not a real place
          </button>
        ) : null}
        {canReopen(site) ? (
          <button
            type="button"
            className="pi-btn-quiet"
            disabled={busy}
            onClick={() => answer.reopen(site)}
            title="Saved by mistake? It goes back to the review list. Nothing is deleted."
          >
            <Undo2 size={14} /> Put back for review
          </button>
        ) : null}
      </div>
      {picking ? <TypeChips current={current} disabled={busy} onPick={pick} /> : null}
      {site.status === 'PROPOSED' ? (
        <p className="pi-note">
          Your answer is the strongest evidence there is — the system learns from it and will stop
          asking about this place.
        </p>
      ) : null}
    </div>
  );
}
