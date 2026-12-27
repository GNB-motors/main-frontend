/**
 * One of the three places of a fleet card. A place without a value says so in
 * words; why it is empty is in the tooltip and is read out as well.
 */
export default function VehicleCardMetric({ icon, label, slot, className = '' }) {
  const Icon = icon;
  const { text, title, estimated, empty } = slot;
  return (
    <div className={`vc-metric ${className}`.trim()} title={title || undefined}>
      <span>
        <Icon size={13} aria-hidden="true" />
        {label}
      </span>
      <b data-empty={empty || undefined}>
        {estimated ? '≈ ' : ''}
        {text}
        {title ? <span className="sr-only"> {title}</span> : null}
      </b>
    </div>
  );
}
