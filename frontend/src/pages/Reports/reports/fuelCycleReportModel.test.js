import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CYCLE_STATUS,
  billedCell,
  burnedCell,
  closedCell,
  compareCell,
  costCell,
  cycleDays,
  cycleSensorAnswered,
  cycleStatus,
  defCell,
  fuelCycleKpis,
  noSensorReason,
  recordedDistanceCell,
  recordedMileageCell,
  sensorDistanceCell,
  sensorMileageCell,
  vehicleCell,
} from './fuelCycleReportModel';

const closed = (over = {}) => ({
  id: 'c1',
  vehicleNumber: 'XX00AA0001',
  driverName: 'Test Driver',
  startDate: '2026-12-06T13:49:00.000Z',
  endDate: '2026-12-08T11:10:00.000Z',
  startOdo: 151083.7,
  endOdo: 151500.2,
  distanceKm: 416.5,
  fuelLiters: 148,
  mileageKmPerL: 2.81,
  cost: 14819.24,
  quality: 'VALID',
  intervalStatus: 'COMPLETED',
  fleetEdgeStatus: 'COMPUTED',
  sensorDistanceKm: 411.4,
  sensorFuelL: 144.5,
  sensorKmPerL: 2.85,
  sensorDefL: 3.5,
  sensorCoveragePct: null,
  sensorPartial: false,
  recordedVsSensor: { distance: false, fuel: false, mileage: false },
  fuelRateInrPerL: 100.13,
  fuelRateSource: 'RECEIPT',
  sensorFuelCost: 14468.78,
  ...over,
});

const open = (over = {}) => ({
  id: 'o1',
  vehicleNumber: 'XX00AA0002',
  startDate: '2026-12-11T07:53:00.000Z',
  endDate: null,
  startOdo: 55424,
  endOdo: null,
  distanceKm: null,
  // The server sends the opening bill's litres on an open cycle.
  fuelLiters: 215.01,
  mileageKmPerL: null,
  quality: 'ONGOING',
  intervalStatus: 'ONGOING',
  fleetEdgeStatus: 'PENDING',
  sensorDistanceKm: null,
  sensorFuelL: null,
  sensorKmPerL: null,
  sensorDefL: null,
  sensorPartial: false,
  recordedVsSensor: null,
  sensorFuelCost: null,
  ...over,
});

const NO_SENSOR = {
  sensorDistanceKm: null,
  sensorFuelL: null,
  sensorKmPerL: null,
  sensorDefL: null,
  recordedVsSensor: null,
  sensorFuelCost: null,
};

describe('status the report opens on', () => {
  it('asks for completed cycles unless the link names a status', () => {
    expect(DEFAULT_CYCLE_STATUS).toBe('COMPLETED');
    expect(cycleStatus({ status: '' })).toBe('COMPLETED');
    expect(cycleStatus({ status: 'ALL' })).toBe('ALL');
    expect(cycleStatus(undefined)).toBe('COMPLETED');
  });
});

describe('cycleSensorAnswered', () => {
  it('is true when the summary or a row carries the sensor half', () => {
    expect(cycleSensorAnswered({ summary: { sensor: { cycles: 0 } }, data: [] })).toBe(true);
    expect(cycleSensorAnswered({ summary: {}, data: [open()] })).toBe(true);
  });

  it('is false for a server that sends only the bill figures', () => {
    expect(cycleSensorAnswered({ summary: { totalCycles: 3 }, data: [{ id: 'x' }] })).toBe(false);
    expect(cycleSensorAnswered(null)).toBe(false);
  });
});

describe('sensor cells', () => {
  it('prints what the sensors measured', () => {
    expect(sensorDistanceCell(closed()).text).toBe('411');
    expect(burnedCell(closed()).text).toBe('145');
    expect(burnedCell(closed({ sensorFuelL: 64.1 })).text).toBe('64.1');
    expect(sensorMileageCell(closed()).text).toBe('2.85');
    expect(defCell(closed()).text).toBe('3.5');
  });

  it('shows a dash and the reason when nothing was measured, never 0', () => {
    const row = closed({ ...NO_SENSOR, fleetEdgeStatus: 'NO_DATA' });
    for (const cell of [sensorDistanceCell(row), burnedCell(row), sensorMileageCell(row)]) {
      expect(cell.text).toBe('—');
      expect(cell.missing).toBe(true);
      expect(cell.details[0]).toMatch(/sent no sensor readings/);
    }
    expect(defCell(closed({ sensorDefL: 0 })).text).toBe('—');
    expect(noSensorReason(closed({ fleetEdgeStatus: 'PENDING' }))).toMatch(/not been worked out/);
    expect(noSensorReason(closed({ fleetEdgeStatus: 'FAILED' }))).toMatch(/could not be/);
    expect(noSensorReason(open())).toMatch(/next full-tank bill/);
  });

  it('marks figures that span only part of the cycle', () => {
    const row = closed({ sensorPartial: true, sensorCoveragePct: 73, recordedVsSensor: null });
    for (const cell of [sensorDistanceCell(row), burnedCell(row), sensorMileageCell(row)]) {
      expect(cell.approx).toBe(true);
      expect(cell.warn).toBe(true);
      expect(cell.details.join(' ')).toMatch(/73% of this cycle/);
    }
    expect(costCell(row).approx).toBe(true);
  });

  it('prices the diesel burned at the truck rate and names the rate', () => {
    const cell = costCell(closed());
    expect(cell.text).toBe('₹14,469');
    expect(cell.details[0]).toBe('144.5 L × ₹100.13/L');
    expect(cell.details[1]).toMatch(/latest fuel bill/);
    const unpriced = costCell(closed({ sensorFuelCost: null, fuelRateInrPerL: null }));
    expect(unpriced.text).toBe('—');
    expect(unpriced.details[0]).toMatch(/No diesel rate/);
  });
});

describe('recorded cells', () => {
  it('prints the figures from the bills', () => {
    expect(recordedDistanceCell(closed()).text).toBe('417');
    expect(billedCell(closed()).text).toBe('148');
    expect(billedCell(closed()).details).toContain('Bill amount: ₹14,819');
    expect(recordedMileageCell(closed()).text).toBe('2.81');
  });

  it('does not put the opening bill on an open cycle', () => {
    expect(billedCell(open()).text).toBe('—');
    expect(recordedDistanceCell(open()).text).toBe('—');
    expect(recordedMileageCell(open()).text).toBe('—');
  });

  it('reads a recorded 0 as not recorded', () => {
    const row = closed({ distanceKm: 0, mileageKmPerL: 0, quality: 'INCOMPLETE' });
    expect(recordedDistanceCell(row)).toMatchObject({ text: '—', missing: true });
    expect(recordedMileageCell(row)).toMatchObject({ text: '—', missing: true });
  });

  it('keeps an impossible km/L on screen, marked', () => {
    const cell = recordedMileageCell(
      closed({ mileageKmPerL: 2333.16, quality: 'IMPLAUSIBLE_KMPL' }),
    );
    expect(cell.text).toBe('2,333');
    expect(cell.warn).toBe(true);
    expect(cell.details[1]).toMatch(/Outside 0.8–8 km\/L/);
  });

  it('marks the recorded figure the server flags against the sensor', () => {
    const row = closed({ recordedVsSensor: { distance: true, fuel: true, mileage: false } });
    expect(recordedDistanceCell(row).warn).toBe(true);
    expect(billedCell(row).warn).toBe(true);
    expect(recordedMileageCell(row).warn).toBe(false);
  });
});

describe('vehicle, opened and closed', () => {
  it('names the driver and odometer of the bills on the truck', () => {
    const cell = vehicleCell(closed());
    expect(cell.text).toBe('XX00AA0001');
    expect(cell.details[0]).toBe('Driver on the bills: Test Driver');
    expect(cell.details[1]).toBe('Odometer on the bills: 1,51,084 → 1,51,500');
  });

  it('says how long a cycle ran or has been open', () => {
    expect(cycleDays(closed())).toBe(1);
    const now = Date.parse('2026-12-21T07:53:00.000Z');
    expect(cycleDays(open(), now)).toBe(10);
    expect(closedCell(open(), now)).toMatchObject({ text: 'Open 10 days', muted: true });
    expect(closedCell(closed()).text).toBe('8 Dec 2026');
    expect(closedCell(closed()).details[1]).toBe('Cycle length: 1 day');
  });
});

describe('compareCell', () => {
  it('shows the gap between recorded and sensor with no verdict', () => {
    const cell = compareCell(closed());
    expect(cell.text).toBe('km +1% · diesel +2%');
    expect(cell.warn).toBe(false);
    expect(cell.details[0]).toBe('Distance: bills 417 km, sensors 411 km');
    expect(cell.details[1]).toBe('Diesel: billed 148 L, burned 144.5 L');
  });

  it('turns amber when the server flags the gap', () => {
    const cell = compareCell(
      closed({
        distanceKm: 637.3,
        fuelLiters: 207,
        sensorDistanceKm: 318.7,
        sensorFuelL: 98.9,
        recordedVsSensor: { distance: true, fuel: true, mileage: false },
      }),
    );
    expect(cell.text).toBe('km +100% · diesel +109%');
    expect(cell.warn).toBe(true);
  });

  it('stops quoting a percentage for an absurd gap', () => {
    const cell = compareCell(
      closed({
        distanceKm: 501651.9,
        sensorDistanceKm: 684.8,
        recordedVsSensor: { distance: true, fuel: false, mileage: true },
      }),
    );
    expect(cell.text).toMatch(/^km far above · diesel /);
  });

  it('says a recorded figure is missing instead of comparing with 0', () => {
    const cell = compareCell(closed({ distanceKm: 0, fuelLiters: 211.16, sensorFuelL: 209.3 }));
    expect(cell.text).toBe('km not recorded · diesel +1%');
  });

  it('does not compare a cycle the sensors covered in part', () => {
    const cell = compareCell(
      closed({ sensorPartial: true, sensorCoveragePct: 73, recordedVsSensor: null }),
    );
    expect(cell.text).toBe('Sensors covered 73%');
    expect(cell.warn).toBe(true);
  });

  it('gives the reason when there is nothing to compare', () => {
    expect(compareCell(open())).toMatchObject({ text: 'Cycle still open', muted: true });
    const none = compareCell(closed({ ...NO_SENSOR, fleetEdgeStatus: 'PENDING' }));
    expect(none).toMatchObject({ text: 'No sensor figures', muted: true });
  });
});

describe('fuelCycleKpis', () => {
  const summary = {
    totalCycles: 84,
    completedCycles: 27,
    recordedKmPerL: 3.1,
    excludedCycles: 12,
    disagreeCycles: 9,
    sensor: { cycles: 18, partialCycles: 7, distanceKm: 9684, fuelL: 3507, kmPerL: 2.76 },
  };

  it('names the cycles each figure rests on', () => {
    const [completed, sensor, recorded, gaps] = fuelCycleKpis(summary);
    expect(completed).toMatchObject({ value: '27', note: 'of 84 cycles' });
    expect(sensor).toMatchObject({ value: '2.76 km/L', note: '18 cycles measured' });
    expect(sensor.hint).toMatch(/7 cycles covered only in part are left out/);
    expect(recorded).toMatchObject({ value: '3.10 km/L', note: '15 cycles · 12 left out' });
    expect(gaps).toMatchObject({ value: '9', note: 'of 18 cycles compared', tone: 'warn' });
  });

  it('shows a dash, not 0 km/L, when no cycle was measured', () => {
    const [completed, sensor, recorded, gaps] = fuelCycleKpis({
      totalCycles: 5,
      completedCycles: 5,
      recordedKmPerL: null,
      excludedCycles: 0,
      disagreeCycles: 0,
      sensor: { cycles: 0, partialCycles: 0, kmPerL: null },
    });
    expect(completed.note).toBe('full tank to full tank');
    expect(sensor).toMatchObject({ value: '—', note: 'no cycle measured' });
    expect(recorded.value).toBe('—');
    expect(gaps).toMatchObject({ value: '0', tone: null });
  });

  it('returns nothing without a summary', () => {
    expect(fuelCycleKpis(null)).toEqual([]);
  });
});
