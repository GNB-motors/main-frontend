import { describe, expect, it } from 'vitest';
import { comparisonRows } from './comparisonRows';

/** The fill of the report: three photos, a message, and our own last fill. */
const fill = {
  source: 'CHAT_IMPORT',
  vehicleReg: 'WB01AB1234',
  litres: 247.77,
  rate: 100.9,
  amount: 24999.99,
  odometerReading: 46097.6,
  odometerSource: 'OCR',
  kmSinceLastFill: { caption: 817.3, odometer: 817.3, previous: { odometerKm: 45280.3 } },
  mileage: { computed: 3.3 },
  time: { value: '2026-12-11T16:43:00Z', source: 'printed' },
  checks: [
    { name: 'TRUCK_ONE', result: 'pass' },
    { name: 'LITRES_MATCH', result: 'unknown' },
    { name: 'PUMP_MATH', result: 'pass' },
    { name: 'ODOMETER_ORDER', result: 'pass' },
    { name: 'KM_MATCH', result: 'pass' },
    { name: 'MILEAGE_MATH', result: 'pass' },
  ],
  chatProof: {
    sentAt: '2026-12-11T16:41:00Z',
    textRead: { truck: 'B1234', litresClaim: null, km: 817.3, mileage: 3.29 },
    photoReads: [
      { photoId: 'p', kind: 'pump', litres: 247.77, amount: 24999.99, plate: null },
      { photoId: 'b', kind: 'bill', litres: 247.77, amount: 24999.99, plate: '1234' },
      { photoId: 'd', kind: 'dashboard', litres: null, odometerKm: 46097.6 },
    ],
  },
};
const line = (row, key) => comparisonRows(row).find((entry) => entry.key === key);

describe('the message, the photo and our data side by side', () => {
  it('takes each value from its own photo and names it', () => {
    expect(line(fill, 'truck')).toMatchObject({
      message: 'B1234',
      photo: '1234 (bill)',
      ours: 'WB01AB1234',
      diff: { text: 'Match' },
    });
    expect(line(fill, 'litres')).toMatchObject({
      message: null,
      photo: '247.77 L (pump, bill)',
      diff: { text: 'Cannot check', tone: 'none' },
    });
    expect(line(fill, 'odometer')).toMatchObject({
      photo: '46,097.6 km (dashboard)',
      ours: '45,280.3 km at the last fill',
      diff: { text: '+817.3 km' },
    });
    expect(line(fill, 'km')).toMatchObject({
      message: '817.3 km',
      ours: '817.3 km',
      diff: { text: 'Match' },
    });
  });

  it('shows how far apart two values are when the server says they differ', () => {
    const row = {
      ...fill,
      checks: [
        { name: 'KM_MATCH', result: 'fail' },
        { name: 'LITRES_MATCH', result: 'fail' },
      ],
      kmSinceLastFill: { odometer: 642.4 },
      chatProof: {
        textRead: { km: 342.2, litresClaim: 28 },
        photoReads: [{ kind: 'pump', litres: 36 }],
      },
    };
    expect(line(row, 'km').diff).toEqual({ text: '300.2 km apart', tone: 'bad' });
    expect(line(row, 'litres').diff).toEqual({ text: '8 L apart', tone: 'bad' });
  });

  it('shows both readings when two photos disagree', () => {
    const row = {
      ...fill,
      chatProof: {
        ...fill.chatProof,
        photoReads: [
          { kind: 'pump', litres: 356 },
          { kind: 'bill', litres: 39.5 },
        ],
      },
    };
    expect(line(row, 'litres').photo).toBe('356 L (pump) · 39.5 L (bill)');
  });

  it('never calls an unchecked value a match, and leaves out a row with no value', () => {
    const rows = comparisonRows({ litres: 100, chatProof: { textRead: { litresClaim: 100 } } });
    expect(rows).toEqual([
      expect.objectContaining({
        key: 'litres',
        message: '100 L',
        diff: expect.objectContaining({ text: 'Cannot check' }),
      }),
    ]);
    expect(comparisonRows({})).toEqual([]);
    expect(comparisonRows(null)).toEqual([]);
  });

  // Found on real fills: 3.2986237236146247 km/L, -2853.9 km/L, and "Differs" beside a dash.
  it('rounds the mileage, and shows no mileage a truck cannot have', () => {
    const ours = (computed) => line({ ...fill, mileage: { computed } }, 'mileage').ours;
    expect(ours(3.2986237236146247)).toBe('3.3 km/L');
    expect(ours(-2853.92)).toBeNull();
  });

  it('asks for a look, and claims no difference, when only one side has a value', () => {
    const row = {
      kmSinceLastFill: { odometer: 499882 },
      checks: [{ name: 'KM_MATCH', result: 'fail' }],
    };
    expect(line(row, 'km')).toMatchObject({
      message: null,
      ours: '4,99,882 km',
      diff: { text: 'Needs a look', tone: 'bad' },
    });
  });

  it('keeps the verdict on the odometer when the km since the last fill are not known', () => {
    const row = { ...fill, kmSinceLastFill: { previous: { odometerKm: 45280.3 } } };
    expect(line(row, 'odometer').diff).toEqual({ text: 'After the last fill', tone: 'ok' });
  });

  // 88 of the 276 real auto-saved fills have no message linked, but kept what it said.
  it('uses what the fill kept of the message when the message itself is not linked', () => {
    const row = {
      litresRead: { pump: 353, captionGiven: 20 },
      kmSinceLastFill: { caption: 971.1, odometer: 971.1 },
      mileage: { stated: 2.8, computed: 2.751 },
      checks: [{ name: 'LITRES_MATCH', result: 'fail' }],
    };
    expect(line(row, 'litres')).toMatchObject({
      message: '20 L',
      photo: '353 L (pump)',
      diff: { text: '333 L apart' },
    });
    expect(line(row, 'km').message).toBe('971.1 km');
    expect(line(row, 'mileage').message).toBe('2.8 km/L');
  });

  it('reads the single photo reading of an older server', () => {
    const row = { chatProof: { textRead: {}, photoRead: { kind: 'PUMP', litres: 120 } } };
    expect(line(row, 'litres').photo).toBe('120 L (pump)');
  });
});
