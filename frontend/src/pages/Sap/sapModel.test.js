import { describe, it, expect } from 'vitest';
import { compareSap, verdictView, canEditSap, sheetCsv } from './sapModel';
import { laneRow } from '../Reports/reports/laneKmReportUtils';
import { autoTripSchema } from '../../schemas/autoTrip.schema';
describe('SAP comparisons', () => {
  it('uses inclusive tolerance boundaries and distinguishes missing km from under SAP', () => {
    expect(compareSap(110, 100).verdict).toBe('WITHIN');
    expect(compareSap(90, 100).verdict).toBe('WITHIN');
    expect(compareSap(111, 100)).toMatchObject({ verdict: 'OVER', deltaPct: 11, deltaKm: 11 });
    expect(compareSap(88, 100).verdict).toBe('UNDER');
    for (const actual of [null, undefined, 0, 9])
      expect(compareSap(actual, 100).verdict).toBe('NO_KM');
    expect(compareSap(100, null).verdict).toBe('NO_KM');
    expect(verdictView({ verdict: 'WITHIN' }, 15).text).toBe('Within 15%');
    expect(verdictView({ verdict: 'UNDER', deltaPct: -12 }).text).toBe('−12%');
  });
  it('allows only the two SAP editor roles', () => {
    expect(canEditSap('OWNER')).toBe(true);
    expect(canEditSap('MANAGER')).toBe(true);
    for (const role of ['SUPER_ADMIN', 'USER', 'DRIVER', undefined])
      expect(canEditSap(role)).toBe(false);
  });
  it('shows every SAP value of a lane and flags the ones that disagree', () => {
    // The lane row as GET /api/reports/lanes really returns it. fe#118's
    // version of this test used a fixture that never existed ({ id, gpsKm,
    // measuredKm, trucks, verdict: 'MATCHES' } with no sap values on it at all),
    // so it could not have caught the one thing this rule is about.
    const row = {
      fromLabel: 'OCL',
      toLabel: 'TOWN',
      sapValues: [100, 200],
      measured: { medianKm: 105, n: 10, trucks: 3, verdict: 'BETWEEN', extraKmPerTrip: 12 },
    };
    expect(laneRow(row)).toMatchObject({
      from: 'OCL',
      to: 'TOWN',
      // Both values, listed. Never 150.
      sapText: '100 / 200',
      severalSap: true,
      verdict: 'BETWEEN',
      extraTotal: 120,
    });
    expect(laneRow({ ...row, sapValues: [100], measured: { ...row.measured, verdict: 'OVER_SAP' } })).toMatchObject({
      severalSap: false,
      verdict: 'OVER_SAP',
    });
    // No trips measured: no extra km invented for the lane.
    expect(laneRow({ fromLabel: 'A', toLabel: 'B', sapValues: [] })).toMatchObject({
      verdict: 'THIN',
      extraTotal: null,
    });
  });
  it('accepts old trips and retains SAP, return and v5 economics', () => {
    expect(autoTripSchema.safeParse({ _id: 'old' }).success).toBe(true);
    expect(
      autoTripSchema.parse({
        _id: 'new',
        km: { return: 80 },
        sap: { status: 'MATCHED', sapKm: 100, oneWay: { verdict: 'WITHIN' } },
        roleEconomics: { return: { km: 80 } },
      }),
    ).toMatchObject({
      km: { return: 80 },
      sap: { sapKm: 100 },
      roleEconomics: { return: { km: 80 } },
    });
  });
  it('reads CSV text and converts only the first workbook sheet', async () => {
    expect(
      await sheetCsv({ name: 'sheet.csv', text: async () => 'FROM,TO,SAP\nA,B,20' }),
    ).toContain('A,B,20');
    const XLSX = await import('xlsx');
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ['FROM', 'TO', 'SAP'],
        ['A', 'B', 20],
      ]),
      'first',
    );
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['WRONG']]), 'second');
    const csv = await sheetCsv({
      name: 'sheet.xlsx',
      arrayBuffer: async () => XLSX.write(book, { type: 'array', bookType: 'xlsx' }),
    });
    expect(csv).toContain('FROM,TO,SAP');
    expect(csv).toContain('A,B,20');
    expect(csv).not.toContain('WRONG');
    await expect(sheetCsv({ name: 'bad.pdf' })).rejects.toThrow('CSV or XLSX');
  });
});
