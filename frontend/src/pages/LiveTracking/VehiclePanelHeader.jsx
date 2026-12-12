import { legLabel, makeLabel, modelLabel, statusLabel } from './vehiclePanelModel';
import { formatIst } from '../../utils/redesign/format';
import FreshnessBadge from '../../components/redesign/FreshnessBadge';
import { effectiveFreshness } from '../../utils/redesign/freshness';
import { ChevronLeft } from 'lucide-react';
import { Button } from '../../components/ui/button';

/** The dot colour of the status pill — the same colours as the map legend. */
function statusDotColor(status, isOffline) {
  const key = String(status || '').toLowerCase();
  if (isOffline || key === 'offline') return 'var(--rd-offline)';
  if (key === 'moving') return 'var(--rd-moving)';
  if (key === 'idle' || key === 'idling') return 'var(--rd-idling)';
  if (key === 'stopped') return 'var(--rd-stopped)';
  return 'var(--rd-offline)';
}

/**
 * VehiclePanelHeader — what truck this is, and is the data live?
 *
 * The freshness line is the important part: a reading from September must
 * never look like a reading from now. The badge says how old the value is,
 * and the account warning appears only when the vendor account is actually
 * disconnected.
 */
export default function VehiclePanelHeader({
  now,
  account = null,
  onOpenAccount = null,
  onBackToFleet = null,
  actions = null,
}) {
  const identity = now?.identity ?? {};
  const view = now?.view ?? {};
  const activity = now?.activity ?? null;
  const trip = now?.trip ?? null;

  const plate = now?.registrationNumber ?? '—';
  const make = makeLabel(identity.make);
  const model = modelLabel(identity.model);
  const modelLine = identity.modelLine ?? null;
  const vehicleName = [make, model].filter(Boolean).join(' ');
  const leg = legLabel(activity?.kind, trip?.leg);

  const gps = now?.readings?.gps ?? null;
  const isLive = effectiveFreshness(gps?.freshness, gps?.ageMin) === 'live';

  const needsRelink = account?.state === 'NEEDS_RELINK' || account?.state === 'RECOVERING';

  return (
    <header className="vehicle-panel-header">
      <div className="vehicle-panel-identity">
        {onBackToFleet ? (
          <Button
            variant="outline"
            size="icon-sm"
            onClick={onBackToFleet}
            title="Back to fleet"
            aria-label="Back to fleet"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
        ) : null}
        <div className="vehicle-panel-plate">{plate}</div>
      </div>
      <span className="vc-state" style={{ '--c': statusDotColor(view.status, view.isOffline) }}>
        <i aria-hidden="true" />
        {statusLabel(view.status)}
      </span>
      {vehicleName || modelLine || leg ? (
        <p className="vehicle-panel-model">
          {[vehicleName, modelLine, leg].filter(Boolean).join(' · ')}
        </p>
      ) : null}
      <div className="vehicle-panel-meta" role="group" aria-label="Vehicle status">
        <FreshnessBadge reading={gps} size="sm" prefix="Last report" />
        {isLive && view.lastFixAt ? <span>{formatIst(view.lastFixAt)}</span> : null}
        {!view.hasGpsFix ? (
          <span>{view.hasPosition ? 'Last known location' : 'No GPS position'}</span>
        ) : null}
        {view.ignition === 'ON' || view.ignition === 'OFF' ? (
          <span>{view.ignition === 'ON' ? 'Engine on' : 'Engine off'}</span>
        ) : null}
        {needsRelink ? (
          <button
            type="button"
            onClick={onOpenAccount}
            className="rounded-full bg-[var(--rd-act-tint)] px-2 py-0.5 text-[12px] font-semibold text-[var(--rd-act-ink)]"
          >
            Account needs re-link
          </button>
        ) : null}
      </div>
      {actions}
    </header>
  );
}
