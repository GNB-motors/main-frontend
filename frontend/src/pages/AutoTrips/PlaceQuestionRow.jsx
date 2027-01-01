import { MapPin } from 'lucide-react';
import { formatNum } from '../../utils/formatters';
import { placeCategoryLabel } from './placeQuestionCategories';
import { useStopLocation } from './useStopLocation';
import { stopLocationName } from './stopLocationName';

export default function PlaceQuestionRow({
  question,
  index,
  active,
  canAnswer,
  selected,
  busy,
  onSelect,
  onOpen,
}) {
  const suggested = question.suggestion?.name?.trim();
  const reference = useStopLocation(question.point);
  const name = stopLocationName(reference, suggested) || suggested || `Stop ${index + 1}`;
  return (
    <article className={`atx-place-review-row${active ? ' is-active' : ''}`} aria-label={name}>
      {canAnswer && suggested ? (
        <input
          type="checkbox"
          aria-label={`Select ${name}`}
          checked={selected}
          disabled={busy}
          onChange={(event) => onSelect(event.target.checked)}
        />
      ) : (
        <MapPin size={16} aria-hidden="true" />
      )}
      <button
        type="button"
        className="atx-place-review-open"
        aria-label={`Review ${name}`}
        aria-pressed={active}
        disabled={busy}
        onClick={onOpen}
      >
        <strong>{name}</strong>
        <span>{suggested ? placeCategoryLabel(question.suggestion.category) : 'Needs a name'}</span>
        <span>
          {question.tripsAffected == null ? '—' : formatNum(question.tripsAffected)} trips ·{' '}
          {question.trucks == null ? '—' : formatNum(question.trucks)}{' '}
          {question.trucks === 1 ? 'truck' : 'trucks'}
        </span>
      </button>
    </article>
  );
}
