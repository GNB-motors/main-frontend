import { describe, expect, it } from 'vitest';
import telematicsRows from './telematicsRows';

const plates = (rows) => rows.map((v) => v.registrationNumber);

describe('telematicsRows', () => {
  const vehicles = [
    {
      registrationNumber: 'WB11F4962',
      manufacturer: 'TATA',
      hasData: true,
      odometerKm: 165,
      kmPerL: 2.5,
    },
    {
      registrationNumber: 'WB25V8040',
      manufacturer: 'ASHOK LEYLAND',
      hasData: true,
      odometerKm: 300,
      kmPerL: null,
    },
    {
      registrationNumber: 'WB11E5562',
      manufacturer: 'Tata Motors',
      hasData: false,
      odometerKm: null,
    },
    {
      registrationNumber: 'WB11R5362',
      manufacturer: 'TATA',
      hasData: true,
      odometerKm: 335,
      kmPerL: 2.9,
    },
  ];

  it('puts the busiest trucks first and silent trucks last', () => {
    expect(plates(telematicsRows(vehicles, {}))).toEqual([
      'WB11R5362',
      'WB25V8040',
      'WB11F4962',
      'WB11E5562',
    ]);
  });

  it('sorts by a picked column either way, keeping missing values at the bottom', () => {
    expect(plates(telematicsRows(vehicles, { sortBy: 'kmPerL', order: 'asc' }))).toEqual([
      'WB11F4962',
      'WB11R5362',
      'WB25V8040',
      'WB11E5562',
    ]);
    expect(plates(telematicsRows(vehicles, { sortBy: 'kmPerL', order: 'desc' }))).toEqual([
      'WB11R5362',
      'WB11F4962',
      'WB25V8040',
      'WB11E5562',
    ]);
  });

  it('narrows by make and by plate search', () => {
    expect(plates(telematicsRows(vehicles, { manufacturer: 'TATA' }))).toEqual([
      'WB11R5362',
      'WB11F4962',
      'WB11E5562',
    ]);
    expect(plates(telematicsRows(vehicles, { search: 'v80' }))).toEqual(['WB25V8040']);
    expect(telematicsRows(null, {})).toEqual([]);
  });
});
