/**
 * Words for a load's rate, its source and its status. Pure; tested in loadText.test.js.
 */
import { inr } from '../shared/opsFormat';

const RATE_UNIT_WORDS = {
  PER_MT: 'per tonne',
  PER_KL: 'per kL',
  PER_KG: 'per kg',
  PER_TRIP: 'per trip',
  PER_KM: 'per km',
  FLAT: 'flat',
};

const RATE_SOURCE_WORDS = {
  RATE_CARD: 'from the rate card',
  DO: 'from the delivery order',
  MANUAL: 'entered by hand',
};

const MATCH_WORDS = {
  PARTY_MATERIAL_ROUTE: 'this payer, material and route',
  PARTY_MATERIAL: 'this payer and material',
  PARTY: 'this payer',
};

export function rateText(rate) {
  if (!rate || rate.amount == null || !rate.unit) return null;
  return `${inr(rate.amount)} ${RATE_UNIT_WORDS[rate.unit] || rate.unit}`;
}

export function rateSourceText(rate) {
  return RATE_SOURCE_WORDS[rate?.source] || null;
}

export function rateUnitWords(unit) {
  return RATE_UNIT_WORDS[unit] || unit;
}

/** "₹820 per tonne · rate card for this payer and material" for a resolve answer. */
export function resolvedText(resolved) {
  if (!resolved?.found) return null;
  const match = MATCH_WORDS[resolved.matchedOn];
  const rate = rateText({ amount: resolved.rate, unit: resolved.unit });
  return [rate, match ? `rate card for ${match}` : 'from the rate card']
    .filter(Boolean)
    .join(' · ');
}

const STATUS = {
  OPEN: { tone: 'info', text: 'Open' },
  DELIVERED: { tone: 'ok', text: 'Delivered' },
  BILLED: { tone: 'neutral', text: 'Billed' },
};

export function loadStatus(load) {
  return STATUS[load?.status] || { tone: 'neutral', text: 'Status not worked out' };
}
