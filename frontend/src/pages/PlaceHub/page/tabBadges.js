import { num } from '../../../utils/formatMoney.js';

const count = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;

/**
 * The small numbers on the tabs. Each counts what its tab lists first, in a
 * unit of its own, so a number that is not a plain count of rows says so ("0
 * now", "6 h") and the tooltip gives the full sentence. Null while loading and
 * after a failed read: an unknown number is never shown as 0.
 */
export default function tabBadges({
  loaded = {},
  errors = {},
  totals,
  liveTotals,
  spots,
  fuel,
  stopHours,
}) {
  const placesKnown =
    loaded.places && !errors.warehouses && !errors.zones && !errors['detected places'];
  const spotsKnown = loaded.idleHistory && !errors['idle history'];
  const toReview = totals?.toReview || 0;
  return {
    places: placesKnown
      ? {
          text: num(totals.places),
          title: [
            count(totals.places, 'confirmed place', 'confirmed places'),
            toReview ? `${num(toReview)} more to review` : null,
          ]
            .filter(Boolean)
            .join(', '),
        }
      : null,
    idling:
      loaded.idling && !errors['live idling']
        ? {
            text: `${num(liveTotals.count)} now`,
            title: `${count(liveTotals.count, 'truck is', 'trucks are')} idling right now. ${
              spotsKnown
                ? `The last 7 days have ${count(spots, 'idle spot', 'idle spots')}.`
                : 'The spots of the last 7 days are in the list.'
            }`,
          }
        : null,
    fuel:
      loaded.fuel && !errors['fuel hotspots']
        ? {
            text: num(fuel.active),
            title: count(fuel.active, 'active fuel risk spot', 'active fuel risk spots'),
          }
        : null,
    stops: stopHours
      ? { text: `${num(stopHours)} h`, title: `${num(stopHours)} hours of stops nobody explained` }
      : null,
  };
}
