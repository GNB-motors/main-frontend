import { describe, expect, it } from 'vitest';
import telematicsModelGroups from './telematicsModelGroups';

const truck = (plate, family, kmPerL, km = 1000) => ({
  registrationNumber: plate,
  modelFamily: family,
  kmPerL,
  odometerKm: km,
  fuelL: km / kmPerL,
});

const many = (family, values, prefix) =>
  values.map((v, i) => truck(`${prefix}${String(i).padStart(2, '0')}`, family, v, 800 + i * 50));

describe('telematicsModelGroups', () => {
  it('makes one panel per model, biggest first, with its median km/L', () => {
    const rows = [
      ...many('Tata 1916', [5.1, 5.3, 5.4, 5.6], 'A'),
      ...many('Tata 4830', [3.0, 3.1, 3.1, 3.2, 3.3, 2.9], 'B'),
    ];
    const { panels } = telematicsModelGroups(rows);
    expect(panels.map((p) => p.family)).toEqual(['Tata 4830', 'Tata 1916']);
    expect(panels[0].trucks).toBe(6);
    expect(panels[0].medianKmPerL).toBe(3.1);
    expect(panels[1].medianKmPerL).toBe(5.35);
  });

  it('rings a truck far from its own model, not from the fleet', () => {
    // 4.6 km/L is normal for a 1916 but far from every other 4830.
    const rows = [
      ...many('Tata 4830', [3.0, 3.1, 3.1, 3.2, 3.3, 2.9], 'B'),
      truck('WB11F4562', 'Tata 4830', 4.6),
      ...many('Tata 1916', [4.5, 4.6, 4.7, 4.8, 4.6], 'A'),
    ];
    const { panels } = telematicsModelGroups(rows);
    const t4830 = panels.find((p) => p.family === 'Tata 4830');
    const t1916 = panels.find((p) => p.family === 'Tata 1916');
    expect(t4830.points.filter((p) => p.outlier).map((p) => p.registrationNumber)).toEqual([
      'WB11F4562',
    ]);
    expect(t1916.points.some((p) => p.outlier)).toBe(false);
  });

  it('judges no truck in a model with too few trucks to compare', () => {
    const rows = [
      ...many('Tata 4830', [3.0, 3.1, 3.1, 3.2, 3.3], 'B'),
      ...many('Tata 4225', [2.0, 3.0, 9.0], 'C'),
    ];
    const t4225 = telematicsModelGroups(rows).panels.find((p) => p.family === 'Tata 4225');
    expect(t4225.points.some((p) => p.outlier)).toBe(false);
    expect(t4225.judged).toBe(false);
  });

  it('puts small models and trucks without a model in one "Other models" panel', () => {
    const rows = [
      ...many('Tata 4830', [3.0, 3.1, 3.1, 3.2, 3.3], 'B'),
      truck('X1', 'Tata 4832', 3.0),
      truck('X2', null, 3.4),
    ];
    const { panels, other } = telematicsModelGroups(rows);
    expect(panels.map((p) => p.family)).toEqual(['Tata 4830']);
    expect(other.trucks).toBe(2);
    expect(other.points.map((p) => p.family).sort()).toEqual(['Model not recorded', 'Tata 4832']);
  });

  it('leaves out trucks under 100 km and those without a km/L, and counts them', () => {
    const rows = [
      ...many('Tata 4830', [3.0, 3.1, 3.1, 3.2, 3.3], 'B'),
      truck('SHORT', 'Tata 4830', 3.0, 40),
      { registrationNumber: 'NOFUEL', modelFamily: 'Tata 4830', odometerKm: 900, kmPerL: null },
    ];
    const out = telematicsModelGroups(rows);
    expect(out.panels[0].trucks).toBe(5);
    expect(out.excluded).toBe(1);
  });

  it('gives every panel the same scales so models compare at a glance', () => {
    const rows = [
      ...many('Tata 4830', [3.0, 3.1, 3.1, 3.2, 3.3], 'B'),
      ...many('Tata 1916', [5.1, 5.3, 5.4], 'A'),
    ];
    const { domain } = telematicsModelGroups(rows);
    expect(domain.y[0]).toBeLessThanOrEqual(3.0);
    expect(domain.y[1]).toBeGreaterThanOrEqual(5.4);
    expect(domain.x[1]).toBeGreaterThanOrEqual(1000);
  });

  it('takes the shared scale from ordinary trucks, so one extreme truck cannot squash every panel', () => {
    const rows = [
      ...many('Tata 4830', [3.0, 3.1, 3.1, 3.2, 3.3, 2.9], 'B'),
      truck('WB11F9362', 'Tata 4830', 10.2),
      ...many('Tata 1916', [5.1, 5.3, 5.4], 'A'),
    ];
    const { domain } = telematicsModelGroups(rows);
    expect(domain.y).toEqual([2.9, 5.4]);
  });
});
