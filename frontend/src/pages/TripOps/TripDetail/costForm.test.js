import { describe, expect, it } from 'vitest';
import { initialCostForm, costFormErrors, toCostPayload } from './costForm';

describe('costForm', () => {
  it('needs a head and a number', () => {
    expect(costFormErrors(initialCostForm())).toEqual({
      tagPath: 'Choose what the money was for.',
      amount: 'Amount must be a number.',
    });
  });

  it('asks before saving a negative amount, as a refund', () => {
    const form = { ...initialCostForm(), tagPath: 'COST/TOLL', amount: '-200' };
    expect(costFormErrors(form).amount).toMatch(/refund/);
    const refund = { ...form, isRefund: true };
    expect(costFormErrors(refund)).toEqual({});
    expect(toCostPayload(refund, { path: 'COST/TOLL' })).toMatchObject({
      amount: -200,
      isRefund: true,
      confirmRefund: true,
    });
  });

  it('sends rev on an edit', () => {
    const form = initialCostForm({ _id: 'c1', rev: 2, amount: 500, tags: [{ path: 'COST/FUEL' }] });
    expect(toCostPayload(form, { path: 'COST/FUEL' }).rev).toBe(2);
  });
});
