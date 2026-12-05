/** A titled group inside the trip details card (moved out of AutoTripDetailPage). */
export default function TripDetailGroup({ title, icon, children }) {
  return (
    <section className="atx-detail-group">
      <h3 className="atx-detail-group-title">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}
