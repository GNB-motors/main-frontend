/**
 * Small phrases several reports build the same way, said in the app language.
 * `t` is a report's useCopy words (see ../copy); each helper falls back to
 * English, which is what a downloaded sheet and the unit tests read.
 *
 * Pure: unit tests live next to it.
 */

import { enT } from '../copy';

/** A count sentence: the `…One` wording for 1, the `…Many` one otherwise. */
export const counted = (t, key, n, vars) => t(`${key}${n === 1 ? 'One' : 'Many'}`, { n, ...vars });

/** "today" / "1 day ago" / "21 days ago"; empty when the age is unknown. */
export function daysAgoText(days, t = enT) {
  if (days == null) return '';
  if (days === 0) return t('agoToday');
  if (days === 1) return t('agoOne');
  return t('agoMany', { n: days });
}

/** "just now" / "12m ago" / "3h ago" / "5d ago" / "2mo ago", like utils/formatters timeAgo. */
export function sinceText(input, now = Date.now(), t = enT) {
  const at = input instanceof Date ? input.getTime() : new Date(input).getTime();
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return t('sinceNow');
  if (minutes < 60) return t('sinceMin', { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('sinceHour', { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 30) return t('sinceDay', { n: days });
  return t('sinceMonth', { n: Math.floor(days / 30) });
}

/** Where a truck's diesel rate came from (the API's `fuelRateSource`). */
const RATE_SOURCE_KEY = { RECEIPT: 'rateFromReceipt', STATE_HISTORY: 'rateFromState' };
export const rateSourceText = (source, t = enT) => t(RATE_SOURCE_KEY[source] || 'rateFromRecord');
