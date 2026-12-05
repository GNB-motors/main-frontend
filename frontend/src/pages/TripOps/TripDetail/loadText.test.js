import { describe, expect, it } from 'vitest';
import { rateText, rateSourceText, resolvedText, loadStatus } from './loadText';

describe('loadText', () => {
  it('reads a rate in words, or nothing when unknown', () => {
    expect(rateText({ amount: 820, unit: 'PER_MT' })).toBe('₹820 per tonne');
    expect(rateText({ amount: null, unit: 'PER_MT' })).toBeNull();
    expect(rateSourceText({ source: 'RATE_CARD' })).toBe('from the rate card');
  });

  it('says which rate card matched', () => {
    expect(resolvedText({ found: true, rate: 900, unit: 'FLAT', matchedOn: 'PARTY' })).toBe(
      '₹900 flat · rate card for this payer',
    );
    expect(resolvedText({ found: false })).toBeNull();
  });

  it('names the status', () => {
    expect(loadStatus({ status: 'DELIVERED' })).toEqual({ tone: 'ok', text: 'Delivered' });
  });
});
