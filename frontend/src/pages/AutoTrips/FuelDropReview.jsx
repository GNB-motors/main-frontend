import { Check, RotateCcw, X } from 'lucide-react';
import { fmtIstMinute } from './tripFuel';
import { REVIEW } from './tripFuelIncidents';

/**
 * The answer row under one fuel drop: "False alarm" / "Real drop" while it is
 * open, "Undo" once answered. Only an owner or a manager sees it (the server
 * refuses everyone else); `busy` holds every button while one answer is saved.
 */
export default function FuelDropReview({ view, busy = false, onReview }) {
  const when = fmtIstMinute(view.at);
  const answer = (review) => onReview(review);
  if (view.review) {
    return (
      <div className="atx-fuel-drop-review">
        <button
          type="button"
          className="atx-btn atx-btn--sm atx-fuel-drop-answer"
          disabled={busy}
          aria-label={`Undo the answer for the fuel drop at ${when}`}
          onClick={() => answer(REVIEW.WITHDRAWN)}
        >
          <RotateCcw size={12} aria-hidden="true" />
          Undo
        </button>
      </div>
    );
  }
  return (
    <div
      className="atx-fuel-drop-review"
      role="group"
      aria-label={`Answer for the fuel drop at ${when}`}
    >
      <button
        type="button"
        className="atx-btn atx-btn--sm atx-fuel-drop-answer"
        disabled={busy}
        aria-label={`Mark the fuel drop at ${when} as a false alarm`}
        onClick={() => answer(REVIEW.FALSE)}
      >
        <X size={12} aria-hidden="true" />
        False alarm
      </button>
      <button
        type="button"
        className="atx-btn atx-btn--sm atx-fuel-drop-answer"
        disabled={busy}
        aria-label={`Mark the fuel drop at ${when} as a real drop`}
        onClick={() => answer(REVIEW.CONFIRMED)}
      >
        <Check size={12} aria-hidden="true" />
        Real drop
      </button>
    </div>
  );
}
