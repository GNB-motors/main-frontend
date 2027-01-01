import { Plug, Unplug } from 'lucide-react';
import { useFleetLink } from '../contexts/fleetLinkContext';

/** The WheelsEye link state of one truck; opens the connections panel. */
export default function FleetLinkWheelseyeChip({ account }) {
  const { data, error, openPanel } = useFleetLink();
  const paused = account?.state === 'NEEDS_RELINK';
  let tone = 'info';
  let label = data || error ? 'WheelsEye' : 'WheelsEye: checking…';
  if (account) {
    tone = paused ? 'warn' : 'ok';
    label = paused ? 'WheelsEye data paused · Reconnect' : 'WheelsEye connected';
  }
  const Icon = paused ? Unplug : Plug;
  return (
    <button
      type="button"
      className={`fleet-link-chip fleet-link-chip--${tone}`}
      style={{ fontSize: 12, padding: '6px 10px' }}
      title={
        paused
          ? `${account.friendlyName || 'WheelsEye'}: see how to reconnect`
          : 'WheelsEye connection details'
      }
      onClick={() => openPanel(account?.accountId)}
    >
      <Icon size={13} aria-hidden="true" />
      {label}
    </button>
  );
}
