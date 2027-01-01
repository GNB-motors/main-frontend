import { DASH } from '@/utils/redesign/format';
import { wholeKm } from '../telematicsFormat';

/** Loaded, empty and outside-trip km of a truck as one small bar. */
export default function TelematicsSplitCell({ row }) {
  const { loadedKm, emptyKm, otherKm } = row;
  if (loadedKm == null || emptyKm == null) {
    return row.hasData ? <span className="tmil-chip">No trip legs</span> : DASH;
  }
  const total = loadedKm + emptyKm + (otherKm || 0);
  const width = (v) => `${total > 0 ? (v / total) * 100 : 0}%`;
  return (
    <div
      className="tmil-cell-split"
      role="img"
      aria-label={`Loaded ${wholeKm(loadedKm)} km, empty ${wholeKm(emptyKm)} km, outside trips ${wholeKm(otherKm)} km`}
    >
      <div className="tmil-split tmil-split--row">
        <span className="tmil-split-loaded" style={{ width: width(loadedKm) }} />
        <span className="tmil-split-empty" style={{ width: width(emptyKm) }} />
        <span className="tmil-split-other" style={{ width: width(otherKm || 0) }} />
      </div>
      <span className="tmil-sub tmil-mono">
        {wholeKm(loadedKm)} · {wholeKm(emptyKm)} · {wholeKm(otherKm)}
      </span>
    </div>
  );
}
