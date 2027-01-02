import { describe, expect, it } from 'vitest';
import { mapUnifiedRow } from '../../Mileage/refuelRows';
import {
  allFillsCount,
  amountCell,
  billCell,
  closedWithoutBill,
  dieselKpis,
  dieselNote,
  driverCell,
  feedHasLitreTotals,
  gapCell,
  odometerCell,
  pageHasBill,
  pumpCell,
  rateCell,
  resultDetails,
  resultLabel,
  resultOptions,
  tankCell,
  tankMinusBill,
  truckCell,
  whenCell,
} from './dieselReportModel';

const NOW = Date.parse('2027-01-02T10:00:00+05:30');

const META = {
  total: 912,
  verified: 178,
  flagged: 18,
  unverified: 178,
  closedNoSlip: 399,
  slipOnly: 136,
  unassessed: 3,
  sensorLitres: 122582,
  sensorFills: 776,
  billedLitres: 48241.4,
  bills: 335,
  unbilledSensorLitres: 88374,
  unconfirmedRises: 90,
  latestBillAt: '2026-12-21T06:30:00.000Z',
  totalSpendInr: 1596775.57,
};

const byKey = (kpis) => Object.fromEntries(kpis.map((k) => [k.key, k]));

describe('dieselKpis', () => {
  it('has nothing to show before the list answers', () => {
    expect(dieselKpis(null)).toBeNull();
  });

  it('shows tank litres and bill litres as two figures, never one sum', () => {
    const kpis = byKey(dieselKpis(META));
    expect(Object.keys(kpis)).toEqual(['tank', 'bills', 'noBill', 'check']);
    expect(kpis.tank).toMatchObject({ value: '1,22,582 L', note: '776 fills' });
    expect(kpis.bills).toMatchObject({ value: '48,241 L', note: '335 bills' });
    expect(kpis.noBill).toMatchObject({
      value: '88,374 L',
      note: '178 to check · 399 closed',
      tone: 'red',
    });
    expect(kpis.check).toMatchObject({ value: '18', tone: 'orange' });
  });

  it('a source with no reading in the dates shows a dash, not 0 L', () => {
    const kpis = byKey(
      dieselKpis({
        ...META,
        sensorLitres: 0,
        sensorFills: 0,
        unbilledSensorLitres: 0,
        unverified: 0,
        closedNoSlip: 0,
        billedLitres: 0,
        bills: 0,
        flagged: 0,
      }),
    );
    expect(kpis.tank).toMatchObject({ value: '—', note: 'no tank reading in these dates' });
    expect(kpis.bills).toMatchObject({ value: '—', note: 'no bill in these dates' });
    expect(kpis.noBill.value).toBe('—');
    expect(kpis.check.value).toBe('0');
    expect(kpis.check.tone).toBeUndefined();
  });

  it('every sensor fill having a bill is a measured 0 L', () => {
    const kpis = byKey(
      dieselKpis({ ...META, unbilledSensorLitres: 0, unverified: 0, closedNoSlip: 0 }),
    );
    expect(kpis.noBill).toMatchObject({ value: '0 L', note: 'every fill has a bill' });
    expect(kpis.noBill.tone).toBeUndefined();
  });

  it('counts fills for a server that sends no litre totals', () => {
    const old = { verified: 12, flagged: 3, unverified: 40, slipOnly: 5, totalSpendInr: 250000 };
    expect(feedHasLitreTotals(old)).toBe(false);
    const kpis = byKey(dieselKpis(old));
    expect(Object.keys(kpis)).toEqual(['fills', 'spend', 'check', 'noBill']);
    expect(kpis.fills).toMatchObject({ value: '60', note: '12 with a matching bill' });
    expect(kpis.noBill.value).toBe('40');
  });
});

describe('dieselNote', () => {
  it('says how far behind the bills are and what the list leaves out', () => {
    const note = dieselNote(META, NOW);
    expect(note.bills.warn).toBe(true);
    expect(note.bills.text).toContain('Latest fuel bill: ');
    expect(note.bills.text).toContain('(11 days ago)');
    expect(note.bills.text).toContain('Fills after it have no bill to compare with yet.');
    expect(note.leftOut).toBe('90 tank rises not confirmed as refuels are left out.');
  });

  it('a recent bill is stated without a warning', () => {
    const note = dieselNote({ latestBillAt: '2027-01-01T06:30:00.000Z', unconfirmedRises: 1 }, NOW);
    expect(note.bills.warn).toBe(false);
    expect(note.bills.text).not.toContain('Fills after it');
    expect(note.leftOut).toBe('1 tank rise not confirmed as a refuel is left out.');
  });

  it('says so when the org has no bill at all', () => {
    expect(dieselNote({ latestBillAt: null }, NOW)).toEqual({
      bills: { text: 'No diesel bill has been logged yet.', warn: true },
      leftOut: null,
    });
  });

  it('stays silent for a server that says neither', () => {
    expect(dieselNote({ verified: 1 }, NOW)).toBeNull();
    expect(dieselNote(null, NOW)).toBeNull();
  });
});

// A made-up truck: this repository is public.
const fill = (over = {}) =>
  mapUnifiedRow({
    id: 'log_1',
    vehicleNumber: 'XX00AA0001',
    vehicleModel: 'Model A',
    at: '2026-12-04T04:45:00.000Z',
    verificationStatus: 'VERIFIED',
    slip: {
      litres: 230,
      rate: 100.27,
      totalAmount: 23062,
      stationName: 'Highway Fuels',
      odometerReading: 146811,
      odometerSource: 'OCR',
      driverName: 'Driver One',
      fuelType: 'DIESEL',
    },
    sensor: {
      litres: 238.4,
      rawLitres: 221,
      bandL: 12.5,
      gainBills: 6,
      billVarianceL: 8.4,
      billToleranceL: 25,
    },
    ...over,
  });

const sensorOnly = (over = {}) =>
  fill({
    id: 'fill_1',
    verificationStatus: 'UNVERIFIED',
    slip: null,
    sensor: { litres: 188.2, rawLitres: 176, odometer: 163656 },
    ...over,
  });

describe('resultOptions', () => {
  it('counts All fills as the list does, closed fills included', () => {
    expect(allFillsCount(META)).toBe(912);
    const options = resultOptions(META);
    expect(options[0]).toEqual({ value: 'all', label: 'All fills (912)' });
    expect(options.find((o) => o.value === 'unverified').label).toBe('Bill missing (178)');
    expect(options.find((o) => o.value === 'closed').label).toBe('No bill · closed (399)');
  });

  it('names the results before the list answers', () => {
    expect(resultOptions(null).map((o) => o.label)).toContain('Bill matches');
  });
});

describe('the cells of a fill with a bill and a tank reading', () => {
  const row = fill();

  it('shows tank litres and bill litres in their own columns', () => {
    expect(truckCell(row)).toMatchObject({ text: 'XX00AA0001', details: ['Model A'] });
    expect(whenCell(row).details).toEqual(['The time written on the bill']);
    expect(tankCell(row).text).toBe('238');
    expect(tankCell(row).details).toEqual([
      'The gauge rose 221 L',
      'Corrected from 6 bills of this truck',
      'Normal error ± 12.5 L',
    ]);
    expect(billCell(row)).toMatchObject({ text: '230', details: ['230 L written on the bill'] });
  });

  it('gives the gap between them with its sign', () => {
    expect(tankMinusBill(row)).toBe(8.4);
    expect(gapCell(row)).toMatchObject({ text: '+8', warn: false });
    expect(gapCell(row).details[0]).toBe('Tank 238.4 L − bill 230 L');
    const short = fill({
      verificationStatus: 'FLAGGED',
      sensor: { litres: 180, billVarianceL: -50, billToleranceL: 25 },
    });
    expect(gapCell(short)).toMatchObject({ text: '−50', warn: true });
    expect(gapCell(short).details).toContain('Outside the usual gap: check the bill');
  });

  it('reads the bill for the driver, the rate, the amount and the odometer', () => {
    expect(driverCell(row).text).toBe('Driver One');
    expect(rateCell(row)).toMatchObject({
      text: '100.27',
      details: ['The rate written on the bill'],
    });
    expect(amountCell(row).details).toEqual(['The amount written on the bill']);
    expect(odometerCell(row)).toMatchObject({
      text: '1,46,811',
      details: ['From: odometer photo'],
    });
    expect(pumpCell(row)).toMatchObject({
      text: 'Highway Fuels',
      details: ['The station name on the bill'],
    });
    expect(resultLabel(row)).toBe('Bill matches');
  });

  it('says when the rate was worked out from the amount', () => {
    const noRate = fill({ slip: { litres: 100, totalAmount: 9500 } });
    expect(rateCell(noRate)).toMatchObject({
      text: '95.00',
      details: ['Bill amount ÷ bill litres'],
    });
  });
});

describe('the cells of a fill with one side missing', () => {
  it('a fill with no bill has dashes on the bill side, with the reason', () => {
    const row = sensorOnly();
    expect(tankCell(row).text).toBe('188');
    expect(billCell(row)).toMatchObject({ text: '—', missing: true });
    expect(billCell(row).details).toEqual(['No bill logged for this fill']);
    expect(gapCell(row)).toMatchObject({
      text: '—',
      details: ['No bill to compare the tank with'],
    });
    expect(tankMinusBill(row)).toBeNull();
    expect(driverCell(row).details).toEqual(['No bill, so no driver on record']);
    expect(rateCell(row).missing).toBe(true);
    expect(amountCell(row).missing).toBe(true);
    expect(whenCell(row).details).toEqual(['The time the tank sensor saw the diesel go in']);
    expect(pageHasBill([row])).toBe(false);
    expect(pageHasBill([row, fill()])).toBe(true);
  });

  it('a bill with no tank reading has a dash on the tank side, not 0', () => {
    const row = fill({ verificationStatus: 'SLIP_ONLY', sensor: null });
    expect(tankCell(row)).toMatchObject({ text: '—', missing: true });
    expect(tankCell(row).details[0]).toBe('No tank reading for this bill');
    expect(gapCell(row).details).toEqual(['No tank reading to compare the bill with']);
    expect(billCell(row).text).toBe('230');
  });

  it('a gauge jump is no diesel, and is not compared with anything', () => {
    const row = sensorOnly({
      verificationStatus: 'SENSOR_GLITCH',
      sensor: { litres: null, rawLitres: 140 },
    });
    expect(tankCell(row)).toMatchObject({ text: '0', muted: true });
    expect(gapCell(row).details).toEqual(['Not a refuel']);
  });

  it('a reading that spans more than one refill is not compared with one bill', () => {
    const row = fill({ verificationStatus: 'UNASSESSED' });
    expect(tankMinusBill(row)).toBeNull();
    expect(gapCell(row).details).toEqual([
      'This tank reading cannot be compared with a single bill',
    ]);
  });

  it('a closed no-bill fill is not a bill to chase, and says what closed it', () => {
    const open = sensorOnly();
    const closed = sensorOnly({ closed: true });
    expect(closedWithoutBill(open)).toBe(false);
    expect(resultLabel(open)).toBe('Bill missing');
    expect(closedWithoutBill(closed)).toBe(true);
    expect(resultLabel(closed)).toBe('No bill · closed');
    expect(resultDetails(closed)).toContain('Closed: the office closed this period');
    expect(resultDetails(sensorOnly({ closed: true, closedBy: 'ALERT' }))).toContain(
      'Closed: the truck’s own refuel alert confirmed this fill',
    );
  });

  it('a fill with no pump name or odometer says so', () => {
    const row = sensorOnly({ sensor: { litres: 90 } });
    expect(pumpCell(row).missing).toBe(true);
    expect(odometerCell(row)).toMatchObject({
      text: '—',
      details: ['No odometer reading with this fill'],
    });
  });
});
