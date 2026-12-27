import { KpiRow } from '../../routeHubShared.jsx';

/** ₹ the API could not compute is unknown, never ₹0. */
const rupees = (n) =>
  typeof n === 'number' && Number.isFinite(n) ? `₹${Math.round(n).toLocaleString('en-IN')}` : '—';

// Each row carries its own honest sub-label. Theft and bill variance are
// REVIEW signals (a suspected loss to check), never a measured figure or an
// accusation; idling/detour/fuel/DEF are genuinely estimated from telemetry.
const WASTE = [
  [
    'theftLossInr',
    'Suspected fuel loss',
    'var(--tone-bad)',
    'var(--tone-bad-tint)',
    'fuel gone while parked · review',
  ],
  [
    'billFraudSuspectInr',
    'Bill variance',
    'var(--tone-bad)',
    'var(--tone-bad-tint)',
    'bill vs tank gap · review',
  ],
  [
    'idlingWasteInr',
    'Idling',
    'var(--tone-warn)',
    'var(--tone-warn-tint)',
    'estimated from telemetry',
  ],
  [
    'detourWasteInr',
    'Detours',
    'var(--tone-warn)',
    'var(--tone-warn-tint)',
    'estimated from telemetry',
  ],
  ['fuelCostInr', 'Fuel', 'var(--tone-info)', 'var(--tone-info-tint)', 'estimated from telemetry'],
  ['defCostInr', 'DEF', 'var(--tone-info)', 'var(--tone-info-tint)', 'estimated from telemetry'],
];

/**
 * The fleet's ₹ layer — the money lost in the window and where it went. Every
 * figure is the API's own number; nothing here is rounded to zero.
 */
export default function MoneyStrip({ money, loading }) {
  if (!money && !loading) return null;
  const m = money?.money || {};
  const items = [
    {
      ic: 'alert',
      l: 'Waste in the window',
      v: rupees(money?.totalWasteInr),
      s: 'suspected loss, idling, detours and fuel — review before acting',
      c: 'var(--tone-bad)',
      tint: 'var(--tone-bad-tint)',
      vc: 'var(--tone-bad)',
    },
    ...WASTE.map(([key, label, c, tint, sub]) => ({
      ic: 'ledger',
      l: label,
      v: rupees(m[key]),
      s: sub,
      c,
      tint,
    })),
  ];
  return (
    <>
      <KpiRow items={items} loading={loading} />
      {money?.disclaimer ? <p className="hint">{money.disclaimer}</p> : null}
    </>
  );
}
