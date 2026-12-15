import { describe, expect, it } from 'vitest';
import {
  keepPicked,
  plateKey,
  searchTrucks,
  spacedPlate,
  togglePick,
  truckOptions,
} from './truckFilterModel';

describe('truck filter', () => {
  it('reads a plate the same with or without spaces and case', () => {
    expect(plateKey('wb 11 k 9162')).toBe('WB11K9162');
    expect(spacedPlate('WB11K9162')).toBe('WB 11 K 9162');
    expect(spacedPlate('BR44GB1462')).toBe('BR 44 GB 1462');
    expect(spacedPlate('TEMP-1')).toBe('TEMP-1');
  });

  it('lists every truck once, sorted', () => {
    expect(truckOptions(['WB11K9162', 'wb 11 k 9162', 'BR44GB1462', null])).toEqual([
      'BR44GB1462',
      'WB11K9162',
    ]);
  });

  it('finds a truck by any part of its number', () => {
    const options = ['BR44GB1462', 'WB11K9162', 'WB11F9162'];
    expect(searchTrucks(options, '9162')).toEqual(['WB11K9162', 'WB11F9162']);
    expect(searchTrucks(options, 'wb 11 k')).toEqual(['WB11K9162']);
    expect(searchTrucks(options, '')).toEqual(options);
  });

  it('picks and unpicks a truck', () => {
    const one = togglePick([], 'WB 11 K 9162');
    expect(one).toEqual(['WB11K9162']);
    expect(togglePick(one, 'WB11K9162')).toEqual([]);
  });

  it('keeps every row with no pick, and only the picked trucks otherwise', () => {
    const rows = [{ reg: 'WB11K9162' }, { reg: 'WB 11 F 9162' }];
    expect(keepPicked(rows, [])).toBe(rows);
    expect(keepPicked(rows, ['WB11F9162'])).toEqual([{ reg: 'WB 11 F 9162' }]);
  });
});
