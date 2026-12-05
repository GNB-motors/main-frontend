/** The small square provider mark in front of each Fleet connections section. */
export default function ProviderMark({ provider }) {
  const kind = provider === 'ialert' ? 'al' : provider === 'wheelseye' ? 'we' : 'tata';
  const label = kind === 'al' ? 'AL' : kind === 'we' ? 'WE' : 'TATA';
  return (
    <span className={`fleet-provider-mark fleet-provider-mark--${kind}`} aria-hidden="true">
      {label}
    </span>
  );
}
