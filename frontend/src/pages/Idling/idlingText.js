import { inr, num } from '@/utils/formatMoney';
import { hoursLabel } from '../PlaceHub/model/placeLabels';
import { idleCellKey } from '../PlaceHub/model/idleSpots.js';
import { hasTime, rangeText } from '../../utils/istRange';
import { rangeLabel } from '../Mileage/mileageDates';

/** The period in words, with its hours when they were chosen. */
export function idlingPeriodText(range) {
  return hasTime(range) ? rangeText(range) : rangeLabel(range);
}

/** What a stop counts as. The server decides it from the org's idle limit. */
export const CLASS_LABEL = {
  excess: 'Excess',
  short: 'Short',
  refuel: 'Refuel',
  unverified: 'Unverified',
};

/** The place's one name: the known site, zone, landmark or town, as the server resolved it. */
export function spotName(spot) {
  return spot?.placeName || spot?.zoneNames?.[0] || 'Unnamed area';
}

/** The spot a stop belongs to. Stops of one known site share a spot across grid cells. */
export function spotIdOf(event) {
  return event.spotId ?? idleCellKey(event.lat, event.lng);
}

/** "stops of 20 min or more", or in words when the limit was not sent. */
export function overLimitText(limitMin) {
  return limitMin == null ? 'stops over your idle limit' : `stops of ${num(limitMin)} min or more`;
}

/** The stops under the limit, on their own line. null when the server did not send them. */
export function shortStopsText({ hours, stops, rupees, unpricedHours, limitMin }) {
  if (hours == null || stops == null) return null;
  const title = limitMin == null ? 'Short stops' : `Short stops (under ${num(limitMin)} min)`;
  if (!stops) return `${title}: none.`;
  const cost = rupees == null ? 'cost unavailable' : inr(rupees);
  const gap = rupees != null && unpricedHours > 0 ? `, ${hoursLabel(unpricedHours)} unpriced` : '';
  return `${title}: ${hoursLabel(hours)} in ${num(stops)} ${stops === 1 ? 'stop' : 'stops'} · ${cost}${gap}. Not counted as excess.`;
}
