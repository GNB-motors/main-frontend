/** A label over a value in the trip details card (moved out of AutoTripDetailPage). */
export default function TripField({ label, children, warn = false, wide = false }) {
  return (
    <div className={`atx-field${wide ? ' atx-detail-field--wide' : ''}`}>
      <span className="atx-field-label">{label}</span>
      <span className={`atx-field-value${warn ? ' is-warn' : ''}`}>{children}</span>
    </div>
  );
}
