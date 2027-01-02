import { describe, expect, it } from 'vitest';
import {
  VEHICLE_SENSOR_EXPORT_COLUMNS,
  billedCell,
  billedShareCell,
  burnedCell,
  costPerKmCell,
  distanceCell,
  fuelCostCell,
  isMaterialGap,
  mileageCell,
  recordedMileageCell,
  sensorAnswered,
  sensorGapNotice,
  vehicleSensorKpis,
} from './vehicleReportModel';
import { withDefaultDates } from './reportFilterParams';

const truck = {
  sensorHasData: true,
  sensorDistanceKm: 3150.4,
  sensorDistanceSource: 'ODOMETER',
  sensorFuelL: 1000,
  sensorKmPerL: 3.15,
  sensorEmptyDays: 0,
  sensorFuelMissingDays: 0,
  sensorFrozenOdometerDays: 0,
  fuelRateInrPerL: 92.5,
  fuelRateSource: 'RECEIPT',
  sensorFuelCost: 92500,
  sensorCostPerKm: 29.37,
  totalRefuels: 3,
  totalDieselLiters: 600,
  totalDieselCost: 55500,
  billedVsBurnedPct: 60,
  averageEfficiencyKmpl: 3.02,
  cycleCount: 2,
  excludedCycleCount: 1,
};

describe('sensorAnswered / sensorGapNotice', () => {
  it('is false for a server that sends no sensor block, with no notice', () => {
    expect(sensorAnswered({ total: 3 })).toBe(false);
    expect(sensorGapNotice({ total: 3 })).toBeNull();
  });

  it('is true and silent when the sensors answered', () => {
    const meta = { sensor: { available: true, days: 30 } };
    expect(sensorAnswered(meta)).toBe(true);
    expect(sensorGapNotice(meta)).toBeNull();
  });

  it('names the longest period when the range is too long', () => {
    const notice = sensorGapNotice({
      sensor: { available: false, reason: 'PERIOD_TOO_LONG', maxDays: 92 },
    });
    expect(notice).toContain('92 days');
    expect(notice).toContain('Fuel bills are shown below');
  });

  it('asks to try again after a failed read', () => {
    expect(sensorGapNotice({ sensor: { available: false, reason: 'READ_FAILED' } })).toContain(
      'try again',
    );
  });
});

describe('isMaterialGap', () => {
  it('needs a tenth of the period, and never fewer than 2 days', () => {
    expect(isMaterialGap(1, 30)).toBe(false);
    expect(isMaterialGap(2, 30)).toBe(false);
    expect(isMaterialGap(3, 30)).toBe(true);
    expect(isMaterialGap(1, 7)).toBe(false);
    expect(isMaterialGap(2, 7)).toBe(true);
    expect(isMaterialGap(0, 0)).toBe(false);
  });
});

describe('sensor cells', () => {
  it('distance names its source', () => {
    const cell = distanceCell(truck, 30);
    expect(cell.text).toBe('3,150 km');
    expect(cell.details).toEqual(['Source: Odometer']);
    expect(cell.warn).toBe(false);
    expect(cell.approx).toBe(false);
  });

  it('GPS-only distance is marked approximate', () => {
    expect(distanceCell({ ...truck, sensorDistanceSource: 'GPS' }, 30).approx).toBe(true);
  });

  it('distance turns amber when much of the period has no data', () => {
    const cell = distanceCell({ ...truck, sensorEmptyDays: 6 }, 30);
    expect(cell.warn).toBe(true);
    expect(cell.details).toContain('No data on 6 days');
  });

  it('a silent truck shows a dash with the reason, never 0', () => {
    const silent = { ...truck, sensorHasData: false, sensorDistanceKm: null, sensorFuelL: null };
    expect(distanceCell(silent, 30)).toMatchObject({ text: '—', missing: true });
    expect(distanceCell(silent, 30).details[0]).toContain('sent no data');
    expect(burnedCell(silent, 30)).toMatchObject({ text: '—', missing: true });
  });

  it('burned diesel says when the engine sent no fuel figure', () => {
    const cell = burnedCell({ ...truck, sensorFuelL: null }, 30);
    expect(cell.text).toBe('—');
    expect(cell.details[0]).toContain('engine sent no fuel figure');
  });

  it('burned diesel notes driven days without a fuel figure', () => {
    const cell = burnedCell({ ...truck, sensorFuelMissingDays: 4 }, 30);
    expect(cell.text).toBe('1,000 L');
    expect(cell.warn).toBe(true);
    expect(cell.details[1]).toContain('4 days');
  });

  it('mileage needs both distance and fuel', () => {
    expect(mileageCell(truck).text).toBe('3.15 km/L');
    expect(mileageCell({ ...truck, sensorKmPerL: null })).toMatchObject({
      text: '—',
      missing: true,
    });
  });
});

describe('bill cells', () => {
  it('billed litres carry the bill count and amount', () => {
    const cell = billedCell(truck);
    expect(cell.text).toBe('600 L');
    expect(cell.details[0]).toContain('3 bills');
  });

  it('a truck with no bill says so', () => {
    expect(billedCell({ ...truck, totalRefuels: 0, totalDieselLiters: 0 })).toMatchObject({
      text: 'No bill',
      missing: true,
    });
  });

  it('billed vs burned shows both sides, and marks only a truck with no bill', () => {
    const cell = billedShareCell(truck);
    expect(cell.text).toBe('60%');
    expect(cell.details[0]).toBe('600 L billed of 1,000 L burned');
    expect(cell.warn).toBe(false);
    expect(billedShareCell({ ...truck, billedVsBurnedPct: 30 }).warn).toBe(false);
    expect(billedShareCell({ ...truck, billedVsBurnedPct: 0, totalDieselLiters: 0 }).warn).toBe(
      true,
    );
  });

  it('billed vs burned is a dash without a measured burn', () => {
    expect(billedShareCell({ ...truck, billedVsBurnedPct: null })).toMatchObject({
      text: '—',
      missing: true,
    });
  });

  it('recorded km/L says which cycles it rests on', () => {
    const cell = recordedMileageCell(truck);
    expect(cell.text).toBe('3.02 km/L');
    expect(cell.details[0]).toBe('2 cycles · 1 excluded');
    expect(
      recordedMileageCell({ ...truck, averageEfficiencyKmpl: null, cycleCount: 0 }),
    ).toMatchObject({ text: '—', missing: true });
  });
});

describe('cost cells', () => {
  it('cost shows litres × rate and where the rate came from', () => {
    const cell = fuelCostCell(truck);
    expect(cell.text).toBe('₹92,500');
    expect(cell.details[0]).toBe('1,000 L × ₹92.50/L');
    expect(cell.details[1]).toContain("truck's latest fuel bill");
    expect(fuelCostCell({ ...truck, fuelRateSource: 'STATE_HISTORY' }).details[1]).toContain(
      'state',
    );
  });

  it('no rate is a dash with the reason, never a guessed price', () => {
    const cell = fuelCostCell({ ...truck, sensorFuelCost: null, fuelRateInrPerL: null });
    expect(cell).toMatchObject({ text: '—', missing: true });
    expect(cell.details[0]).toContain('No diesel rate');
  });

  it('cost per km is rate over km/L', () => {
    expect(costPerKmCell(truck).text).toBe('₹29.37');
    expect(costPerKmCell({ ...truck, sensorCostPerKm: null })).toMatchObject({
      text: '—',
      missing: true,
    });
  });
});

describe('vehicleSensorKpis', () => {
  const sensor = {
    trucks: 130,
    trucksWithData: 126,
    trucksWithFuel: 111,
    trucksWithKmPerL: 111,
    distanceKm: 423173,
    fuelL: 121760,
    kmPerL: 3.15,
    fuelCost: 12189828,
    unpricedFuelL: 0,
    billedLiters: 50345,
    billedOnMeasuredLiters: 43894,
    billedVsBurnedPct: 36,
  };

  it('every figure says how many trucks it rests on', () => {
    const kpis = vehicleSensorKpis(sensor);
    expect(kpis.map((k) => k.key)).toEqual(['distance', 'burned', 'mileage', 'cost', 'billed']);
    expect(kpis[0]).toMatchObject({ value: '4,23,173 km', note: '126 of 130 trucks' });
    expect(kpis[1]).toMatchObject({ value: '1,21,760 L', note: '111 of 130 trucks' });
    expect(kpis[2].value).toBe('3.15 km/L');
    expect(kpis[4]).toMatchObject({ value: '50,345 L', note: '36% of burned', tone: 'warn' });
  });

  it('says how many litres have no rate', () => {
    const cost = vehicleSensorKpis({ ...sensor, unpricedFuelL: 2400 })[3];
    expect(cost.note).toBe('2,400 L not priced');
  });

  it('is empty without a sensor summary', () => {
    expect(vehicleSensorKpis(null)).toEqual([]);
  });
});

describe('export', () => {
  it('keeps sensor and bill figures in separate, named columns', () => {
    const labels = VEHICLE_SENSOR_EXPORT_COLUMNS.map((c) => c.label);
    expect(labels).toContain('Diesel burned, sensor (L)');
    expect(labels).toContain('Diesel billed (L)');
    expect(labels).toContain('Assigned driver');
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('withDefaultDates', () => {
  const bare = { dates: '', from: '', to: '' };

  it('applies the report default only when the link names no dates', () => {
    expect(withDefaultDates(bare, '30DAYS').dates).toBe('30DAYS');
    expect(withDefaultDates({ ...bare, dates: '7DAYS' }, '30DAYS').dates).toBe('7DAYS');
    expect(
      withDefaultDates({ ...bare, from: '2026-12-01', to: '2026-12-05' }, '30DAYS').dates,
    ).toBe('');
  });

  it('ignores a missing or unknown default', () => {
    expect(withDefaultDates(bare, '')).toBe(bare);
    expect(withDefaultDates(bare, 'FOREVER')).toBe(bare);
  });
});
