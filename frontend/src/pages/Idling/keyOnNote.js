import { inr } from '@/utils/formatMoney';

const LEAD = 'This truck sends only its key-on signal, so the engine itself is not measured.';

function rateSource(rate) {
  if (rate.source === 'OWN') return "this truck's own idle burn";
  return rate.donorCount
    ? `median idle burn of ${rate.donorCount} same-model trucks`
    : 'median idle burn of same-model trucks';
}

/**
 * Label and tooltip for a key-on-only (IGNITION) idle stop. The server prices
 * it as key-on minutes x an idle rate, which over-counts whenever the key is on
 * with the engine off, so the litres are an upper bound and the copy says so.
 */
export default function keyOnNote(event) {
  const rate = event?.keyOnRate || event?.consumptionEstimate;
  if (!rate?.litresPerHour || event.litres == null) {
    return {
      label: 'key on, engine not measured',
      title: `${LEAD} No idle burn is known for it yet, so no diesel is charged.`,
    };
  }
  const minutes = Math.round(Number(event.ignitionMin ?? event.durationMin) || 0);
  const rupees = event.rupees == null ? '' : `, ${inr(event.rupees)}`;
  return {
    label: 'key on, upper bound',
    title:
      `${LEAD} Diesel is an upper bound: ${minutes} min key on × ${rate.litresPerHour} L/h ` +
      `(${rateSource(rate)}) = ${event.litres} L${rupees}.`,
  };
}
