import { describe, it, expect } from 'vitest';
import {
  GST_ESTIMATE_LABEL,
  cashToPayWords,
  defaultMonth,
  dueDateText,
  fyFromMonth,
  keepPer100Text,
  monthLabel,
  monthOptions,
  rowsSummary,
  sideLabel,
  untaxedText,
} from './gstPositionModel';

describe('gstPositionModel', () => {
  it('labels the page as an estimate, in the exact words the owner expects', () => {
    expect(GST_ESTIMATE_LABEL).toBe(
      'Estimate from bills in GNB — confirm with your CA before filing.',
    );
  });

  it('names the month', () => {
    expect(monthLabel('2026-12')).toBe('December 2026');
    expect(monthLabel('2026-04')).toBe('April 2026');
    expect(monthLabel('nonsense')).toBe('');
    expect(defaultMonth(new Date(2026, 11, 5))).toBe('2026-12');
  });

  it('knows the financial year a month belongs to — April to March', () => {
    expect(fyFromMonth('2026-12')).toBe('2026-27');
    expect(fyFromMonth('2026-04')).toBe('2026-27');
    expect(fyFromMonth('2026-03')).toBe('2025-26');
  });

  it('offers the running month and the ones before it', () => {
    const options = monthOptions(3, new Date(2026, 11, 5));
    expect(options).toHaveLength(3);
    expect(options[0]).toEqual({ value: '2026-12', label: 'December 2026' });
    expect(options[2].value).toBe('2026-10');
  });

  it('says what every ₹100 of GST leaves behind', () => {
    expect(keepPer100Text(72, (n) => `₹${n}`)).toBe(
      'Of every ₹100 GST you charge, you keep ₹72 back as credit.',
    );
    expect(keepPer100Text(0, (n) => `₹${n}`)).toMatch(/Nothing comes back/);
  });

  it('explains the cash to pay', () => {
    expect(cashToPayWords(0)).toMatch(/Nothing to pay/);
    expect(cashToPayWords(30000)).toMatch(/minus the credit you can claim/);
  });

  it('names the bills that were never taxed', () => {
    expect(untaxedText({ count: 0 })).toBe('Every bill in this month is taxed.');
    expect(untaxedText({ count: 2, before: '2026-12-01' })).toContain(
      '2 bills never got a GST number',
    );
  });

  it('dates the due date, and says nothing when there is none', () => {
    expect(dueDateText('2026-12-20T00:00:00Z')).toBe('20 December 2026');
    expect(dueDateText(null)).toBe('');
  });

  it('names the side of the ledger and summarises the rows behind a number', () => {
    expect(sideLabel('credit')).toBe('purchase bills');
    expect(sideLabel('output')).toBe('sales bills');
    expect(rowsSummary('output', [{ gst: 10 }, { gst: 5 }])).toBe('2 sales bills · 15 GST');
    expect(rowsSummary('credit', [])).toMatch(/No purchase bills/);
  });
});
