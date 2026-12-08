import { Plug, Unplug } from 'lucide-react';
import { useFleetLink } from '../../contexts/fleetLinkContext';
import { connectionBadge } from './ialertAccountsModel.js';
import { ialertRenewalNote } from '../../lib/fleetConnections';
import '../../components/FleetLink.css';

export default function IalertAccountLink({ account, row, loading }) {
  const { enabled, openPanel } = useFleetLink();
  if (!enabled) return null;

  // The portal's admin state can stop a link even while the session is active.
  const status = {
    ...row,
    accountStatus:
      account.status === 'ACTIVE' ? (row?.accountStatus ?? account.status) : account.status,
  };
  const badge = connectionBadge(status);
  const unknown = !row && account.status === 'ACTIVE';
  const label = unknown
    ? loading
      ? 'Checking iALERT…'
      : 'Connection status unavailable'
    : badge.label;
  const tone = unknown || badge.tone === 'grey' ? 'info' : badge.tone;
  const Icon = badge.tone === 'ok' ? Plug : Unplug;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <button
        type="button"
        className={`fleet-link-chip fleet-link-chip--${tone}`}
        onClick={() => openPanel(row?.accountId)}
        title="iALERT connection details"
      >
        <Icon size={11} aria-hidden="true" />
        {label}
      </button>
      {row && status.accountStatus === 'ACTIVE' ? <span>{ialertRenewalNote(status)}</span> : null}
    </div>
  );
}
