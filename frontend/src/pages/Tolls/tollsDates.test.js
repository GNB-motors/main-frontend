import { describe, expect, it } from 'vitest';
import { tollDateSelection, tollDateParams } from './tollsDates';

const now = new Date('2026-12-19T18:30:00.000Z'); // Midnight on 20 December in IST.
const selection = (query) => tollDateSelection(new URLSearchParams(query), now);

describe('Tolls date selection', () => {
  it('defaults to the same 30 inclusive IST days as Mileage at the day boundary', () => {
    expect(selection('')).toEqual({
      preset: '30DAYS',
      range: { from: '2026-11-21', to: '2026-12-20' },
    });
    expect(selection('dates=YESTERDAY').range).toEqual({ from: '2026-12-19', to: '2026-12-19' });
  });

  it('retains historic multi-year ranges without a lookback cutoff', () => {
    expect(selection('from=2018-12-31&to=2021-01-02')).toEqual({
      preset: null,
      range: { from: '2018-12-31', to: '2021-01-02' },
    });
  });

  it('keeps old month links, including leap years, and lets new dates take precedence', () => {
    expect(selection('month=2024-02').range).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(selection('month=2024-02&dates=TODAY').range).toEqual({
      from: '2026-12-20',
      to: '2026-12-20',
    });
    expect(selection('month=2024-02&from=2021-01-01&to=2021-01-03').range).toEqual({
      from: '2021-01-01',
      to: '2021-01-03',
    });
  });

  it.each([
    'from=2026-02-29&to=2026-03-01',
    'from=2026-12-20&to=2026-12-19',
    'from=2026-12-01',
    'dates=BAD',
  ])('uses a safe default for invalid URL dates: %s', (query) => {
    expect(selection(query).preset).toBe('30DAYS');
  });

  it('uses the compatible month API only for an entire calendar month', () => {
    expect(tollDateParams({ from: '2024-02-01', to: '2024-02-29' })).toEqual({ month: '2024-02' });
    expect(tollDateParams({ from: '2024-02-01', to: '2024-02-28' })).toEqual({
      from: '2024-02-01',
      to: '2024-02-28',
    });
  });
});
