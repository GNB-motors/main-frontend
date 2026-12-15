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
}) {
  const identity = now?.identity ?? {};
  const view = now?.view ?? {};
  const activity = now?.activity ?? null;
  const trip = now?.trip ?? null;

  const plate = now?.registrationNumber ?? '—';
  const make = makeLabel(identity.make);
  const model = modelLabel(identity.model);
  const modelLine = identity.modelLine ?? null;
  const leg = legLabel(activity?.kind, trip?.leg);

  const gps = now?.readings?.gps ?? null;
  const isLive = effectiveFreshness(gps?.freshness, gps?.ageMin) === 'live';

  const needsRelink = account?.state === 'NEEDS_RELINK' || account?.state === 'RECOVERING';

  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2">
      <div className="flex flex-wrap items-center gap-2">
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
        <div className="text-[22px] leading-7 font-bold text-[var(--rd-ink)]">{plate}</div>
      </div>
      <div
        role="group"
        aria-label="Vehicle status"
        className="row-span-3 flex max-w-[144px] flex-col items-stretch gap-1.5"
      >
        <span className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--rd-card-2)] px-2.5 py-1 text-center text-[12px] font-semibold text-[var(--rd-ink)]">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundColor: statusDotColor(view.status, view.isOffline) }}
          />
          {statusLabel(view.status)}
          {leg ? <span className="font-normal text-[var(--rd-ink-2)]">· {leg}</span> : null}
        </span>
        <span className="rounded-full border border-[var(--rd-line)] px-2 py-0.5 text-center text-[11px] text-[var(--rd-ink-2)]">
          {view.hasGpsFix
            ? 'GPS fix'
            : view.hasPosition
              ? `Last known position${view.ageMin != null ? ` · ${Math.round(view.ageMin)} min ago` : ''}`
              : 'No GPS position'}
        </span>
        {view.ignition === 'ON' || view.ignition === 'OFF' ? (
          <span className="rounded-full border border-[var(--rd-line)] px-2 py-0.5 text-center text-[11px] text-[var(--rd-ink-2)]">
            {view.ignition === 'ON' ? 'Engine on' : 'Engine off'}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-[var(--rd-ink-2)]">
        <span>
          {make ? `${make} ${model ?? ''}`.trim() : 'Make not known'}
          {modelLine ? ` (${modelLine})` : ''}
        </span>
        {model ? null : <span className="text-[var(--rd-ink-3)]">Model not known</span>}
      </div>

      {/* Freshness and the last report */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
        <FreshnessBadge reading={now?.readings?.gps ?? null} size="sm" prefix="Last report" />
        <span className="text-[var(--rd-ink-3)]">
          {view.lastFixAt
            ? isLive
              ? `last report ${formatIst(view.lastFixAt)}`
              : `at ${formatIst(view.lastFixAt)}`
            : 'no report yet'}
        </span>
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
    </header>
  );
}
