import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { buildWorkbook, changeText, readWorkbook } from './complianceExcel';

const TRUCKS = [
  {
    _id: 'a'.repeat(24),
    registrationNumber: 'TEST-TRUCK-1',
    documents: { RC: { expiryDate: '2027-12-30T18:30:00.000Z' } },
  },
  { _id: 'b'.repeat(24), registrationNumber: 'TEST-TRUCK-2', documents: {} },
];
const DRIVERS = [
  {
    id: 'c'.repeat(24),
    name: 'Test Driver',
    documents: { DRIVER_LICENSE: { numberEnding: '1234' } },
  },
];
const toBuffer = (workbook) => XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
const sheetOf = (workbook) => workbook.Sheets[workbook.SheetNames[0]];

describe('the compliance Excel file', () => {
  it('comes back the way it went out, with the day before the month', async () => {
    const workbook = await buildWorkbook('vehicles', TRUCKS);
    expect(sheetOf(workbook)['!cols'][0].hidden).toBe(true);
    expect(sheetOf(workbook).C2).toMatchObject({ t: 's', v: '31-12-2027' });
    const rows = await readWorkbook('vehicles', toBuffer(workbook));
    // The second truck has nothing filled in, so it is not sent.
    expect(rows).toEqual([
      expect.objectContaining({ id: TRUCKS[0]._id, name: 'TEST-TRUCK-1', RC: '31-12-2027' }),
    ]);
  });

  it('keeps the cells as text, so Excel does not turn 05-06-2027 into another day', async () => {
    const workbook = XLSX.read(toBuffer(await buildWorkbook('vehicles', TRUCKS)), {
      type: 'array',
      cellNF: true,
    });
    expect(sheetOf(workbook).C2.z).toBe('@');
  });

  it('reads a real Excel date as its calendar day', async () => {
    const workbook = await buildWorkbook('vehicles', TRUCKS);
    // 46753 = 1 Jan 2028 in Excel's own day count.
    sheetOf(workbook).D3 = { t: 'n', v: 46753, z: 'dd-mm-yyyy' };
    const rows = await readWorkbook('vehicles', toBuffer(workbook));
    expect(rows[1]).toMatchObject({ name: 'TEST-TRUCK-2', INSURANCE: '2028-01-01', RC: '' });
  });

  it('reads licence details and never sends the column that is only for the reader', async () => {
    const workbook = await buildWorkbook('drivers', DRIVERS);
    expect(sheetOf(workbook).C2.v).toBe('1234');
    sheetOf(workbook).D2 = { t: 's', v: ' XX0020200000001 ' };
    sheetOf(workbook).E2 = { t: 's', v: '15/01/1990' };
    expect(await readWorkbook('drivers', toBuffer(workbook))).toEqual([
      {
        id: DRIVERS[0].id,
        name: 'Test Driver',
        licenseNumber: 'XX0020200000001',
        dateOfBirth: '15/01/1990',
        licenseExpiryDate: '',
      },
    ]);
  });

  it('refuses a file that was not made here, and an empty one', async () => {
    const other = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      other,
      XLSX.utils.aoa_to_sheet([
        ['Truck', 'RC'],
        ['X', '1'],
      ]),
    );
    await expect(readWorkbook('vehicles', toBuffer(other))).rejects.toThrow(/Download it/);
    const empty = await buildWorkbook('vehicles', [TRUCKS[1]]);
    await expect(readWorkbook('vehicles', toBuffer(empty))).rejects.toThrow(/anything filled in/);
  });

  it('says a change in words', () => {
    expect(changeText({ field: 'INSURANCE', from: null, to: '2027-12-30T18:30:00.000Z' })).toBe(
      'Insurance valid till: empty → 31 Dec 2027',
    );
    expect(changeText({ field: 'licenseNumber', from: 'A1', to: 'B2' })).toBe(
      'Licence number: A1 → B2',
    );
  });
});
