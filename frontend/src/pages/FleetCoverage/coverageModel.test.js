import { describe, expect, it } from 'vitest';
import {
  coverageNumbers,
  filterChips,
  filterTrucks,
  leftOutCount,
  toggleFilter,
  truckAction,
  truckKey,
  trucksOf,
} from './coverageModel.js';

const truck = (fields) => ({
  registrationNumber: 'WB01ZZ0001',
  vin: null,
  model: 'Test 2518',
  manufacturer: 'TATA',
  inFleet: true,
  providers: { fleetEdge: false, ialert: false, wheelseye: false },
  reporting: false,
  ...fields,
});
const onBoth = truck({ providers: { fleetEdge: true, wheelseye: true }, reporting: true });
const noGps = truck({ registrationNumber: 'WB01ZZ0002' });
const missing = truck({
  registrationNumber: 'WB01ZZ0003',
  inFleet: false,
  providers: { wheelseye: true },
  model: null,
  manufacturer: null,
});
const noPlate = truck({
  registrationNumber: null,
  vin: 'TESTVIN0000000004',
  inFleet: false,
  providers: { fleetEdge: true },
});
const silent = truck({ registrationNumber: 'WB01ZZ0005', providers: { fleetEdge: true } });
const trucks = [onBoth, noGps, missing, noPlate, silent];

describe('trucksOf', () => {
  it('puts the trucks with something to do first', () => {
    expect(trucksOf({ trucks })).toEqual([missing, noPlate, noGps, onBoth, silent]);
    expect(trucksOf(null)).toEqual([]);
  });

  it('still lists the trucks of a backend that sends the old lists only', () => {
    const rows = trucksOf({
      linked: [{ registrationNumber: 'WB01ZZ0001', telematicsProvider: 'IALERT' }],
      onlyInFleetEdge: [{ registrationNumber: 'NA', vin: 'TESTVIN0000000004' }],
      onlyInFleetMaster: [{ registrationNumber: 'WB01ZZ0002', model: 'Test 2518' }],
    });
    expect(rows.map((row) => [row.registrationNumber, row.vin, row.inFleet])).toEqual([
      [null, 'TESTVIN0000000004', false],
      ['WB01ZZ0002', null, true],
      ['WB01ZZ0001', null, true],
    ]);
    expect(rows[2].providers).toEqual({ ialert: true });
  });
});

describe('the numbers', () => {
  it('come from the server and are unknown, not 0, when it does not send them', () => {
    expect(coverageNumbers({ summary: { coveragePct: 91.8, notInFleet: 0 } })).toMatchObject({
      coveragePct: 91.8,
      notInFleet: 0,
      reportingNow: null,
    });
    // The old share (linked / listed by FleetEdge) could pass 100 %.
    expect(coverageNumbers({ summary: { linked: 128, inFleetEdge: 100 } }).coveragePct).toBeNull();
  });

  it('says how many old records were left out', () => {
    expect(leftOutCount({ summary: { staleFleetEdge: 16, staleIalert: 1 } })).toBe(17);
    expect(leftOutCount(null)).toBe(0);
  });
});

describe('filters', () => {
  it('offers only the filters that match a truck', () => {
    expect(filterChips(trucks).map((chip) => [chip.key, chip.count])).toEqual([
      ['notInFleet', 2],
      ['inFleetNoGps', 1],
      ['silent', 1],
      ['fleetEdge', 3],
      ['wheelseye', 2],
    ]);
  });

  it('combines one state with one provider and the search', () => {
    let chosen = toggleFilter([], 'notInFleet');
    chosen = toggleFilter(chosen, 'fleetEdge');
    expect(filterTrucks(trucks, { filters: chosen })).toEqual([noPlate]);
    chosen = toggleFilter(chosen, 'wheelseye');
    expect(chosen).toEqual(['notInFleet', 'wheelseye']);
    expect(filterTrucks(trucks, { filters: chosen })).toEqual([missing]);
    expect(toggleFilter(chosen, 'wheelseye')).toEqual(['notInFleet']);
    expect(filterTrucks(trucks, { q: 'vin0000000004' })).toEqual([noPlate]);
  });
});

describe('truckAction', () => {
  it('names one step per truck', () => {
    expect(truckAction(noPlate)).toBe('details');
    expect(truckAction(missing)).toBe('details');
    expect(truckAction({ ...missing, model: 'Test', manufacturer: 'TATA' })).toBe('add');
    expect(truckAction({ ...missing, vin: 'TESTVIN0000000003', providers: { ialert: true } })).toBe(
      'ialert',
    );
    expect(truckAction(onBoth)).toBeNull();
    expect(truckAction(silent, { state: 'NEEDS_RELINK' })).toBe('reconnect');
    expect(truckAction(missing, { state: 'NEEDS_RELINK' })).toBe('details');
  });
});

describe('truckKey', () => {
  it('keeps two trucks without a plate apart', () => {
    expect(truckKey(noPlate, 0)).toBe('TESTVIN0000000004');
    expect(truckKey({ registrationNumber: null, vin: null }, 3)).toBe('truck-3');
  });
});
