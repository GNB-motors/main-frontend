import { Layers } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import PlaceMapModal from './PlaceMapModal.jsx';
import RegionMap from './RegionMap.jsx';
import {
  canUndoRegion,
  memberTitle,
  regionPoints,
  regionRoles,
  regionSpread,
  regionTitle,
  regionWhy,
  visitsLabel,
} from './model/regionRows.js';

/**
 * One group on the map with its members, the question and what each answer
 * does. An answered group shows the answer and lets the person take it back.
 */
export default function RegionReviewDialog({ region, canAnswer, busy, onDecide, onClose }) {
  const members = regionPoints(region);
  const facts = [regionSpread(region), visitsLabel(region.visits), regionRoles(region)];
  const undo = !canAnswer && canUndoRegion(region);
  return (
    <PlaceMapModal
      open
      onOpenChange={(open) => (open ? null : onClose())}
      icon={<Layers size={18} />}
      title={regionTitle(region)}
      subtitle={facts.filter(Boolean).join(' · ')}
      map={<RegionMap region={region} />}
      footer={
        canAnswer ? (
          <>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onDecide('REJECT')}>
              No, separate places
            </Button>
            <Button size="sm" disabled={busy} onClick={() => onDecide('CONFIRM')}>
              Yes, one place
            </Button>
          </>
        ) : undo ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onDecide('REOPEN')}>
            Undo this answer
          </Button>
        ) : null
      }
    >
      <div className="pi-region-review">
        <p className="pi-region-why">{regionWhy(region)}</p>
        <ol className="pi-region-members" aria-label="Stop points">
          {members.map((m) => (
            <li key={m._id}>
              <span title={memberTitle(m)}>{memberTitle(m)}</span>
              <em>{visitsLabel(m.visits) || '—'}</em>
            </li>
          ))}
        </ol>
        {canAnswer ? (
          <div className="pi-region-question">
            <strong>Are these one place?</strong>
            <p>If yes, driving between them will not count as a trip and their visits add up.</p>
            <p>If no, they stay separate and we do not ask again.</p>
          </div>
        ) : null}
      </div>
    </PlaceMapModal>
  );
}
