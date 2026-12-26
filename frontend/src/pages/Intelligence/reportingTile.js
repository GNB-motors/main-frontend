import { formatIst, formatNumber } from '@/utils/redesign/format';

const plate = (value) =>
  String(value ?? '')
    .replace(/\s/g, '')
    .toUpperCase();

const NAMED = 12;

/**
 * The "Trucks reporting" tile, from each truck's own newest reading.
 *
 * It is never worked out from the "No data" issues: that rule skips a truck
 * that never reported and one silent for over a month, so the fleet minus its
 * issues would count both as reporting.
 */
export function reportingTile(fleet, { vehicle = '', driver = '', loading = false } = {}) {
  const unknown = (context) => ({ value: null, suffix: null, tone: 'info', context, why: null });
  if (driver) return unknown('Counted per truck, not per driver');
  if (!fleet) return unknown(loading ? 'Loading…' : 'Not available for this period');
  if (fleet.quiet === undefined) return unknown('Not measured yet');
  if (fleet.quiet === null) return unknown('Counted live, so not for a period that has ended');

  const quiet = fleet.quiet;
  if (vehicle) {
    const own = quiet.find((truck) => plate(truck.registrationNumber) === plate(vehicle));
    if (!own) {
      return {
        value: 'Yes',
        suffix: null,
        tone: 'good',
        context: 'Sent data in the last day',
        why: null,
      };
    }
    return {
      value: 'Silent',
      suffix: null,
      tone: 'act',
      context: own.lastDataAt
        ? `Last data ${formatIst(own.lastDataAt, { withDate: true })}`
        : 'Never sent any data',
      why: null,
    };
  }

  const names = quiet.slice(0, NAMED).map((truck) => truck.registrationNumber);
  const more = quiet.length - names.length;
  const parts = [
    fleet.silent ? `${formatNumber(fleet.silent)} silent` : null,
    fleet.neverReported ? `${formatNumber(fleet.neverReported)} never sent data` : null,
    fleet.disconnected ? `${formatNumber(fleet.disconnected)} on a disconnected account` : null,
  ].filter(Boolean);
  return {
    value: formatNumber(fleet.reporting),
    suffix: `of ${formatNumber(fleet.trucks)}`,
    tone: quiet.length ? 'watch' : 'good',
    context: parts.join(' · ') || 'Every truck sent data in the last day',
    why: {
      text: quiet.length
        ? `Not reporting: ${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}.`
        : 'Every registered truck has sent a reading in the last day.',
      basis: 'A truck counts as reporting when its newest reading is less than a day old.',
    },
  };
}
