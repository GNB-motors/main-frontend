import { describe, expect, it } from 'vitest';
import telematicsClusters from './telematicsClusters';

const t = (plate, odometerKm, kmPerL) => ({ registrationNumber: plate, odometerKm, kmPerL });

const fleet = [
  // a busy, ordinary group
  t('A1', 1000, 2.0),
  t('A2', 1100, 2.1),
  t('A3', 1050, 2.2),
  t('A4', 950, 2.1),
  t('A5', 1200, 2.0),
  // a light group running further on a litre
  t('B1', 500, 5.0),
  t('B2', 450, 5.2),
  t('B3', 550, 4.9),
  t('B4', 520, 5.1),
  // a short-run group
  t('C1', 200, 3.0),
  t('C2', 250, 3.1),
  t('C3', 180, 2.9),
  t('C4', 220, 3.0),
  // far from every group
  t('ODD', 1150, 0.9),
  // too little distance to judge
  t('SHORT', 30, 9),
];

describe('telematicsClusters', () => {
  it('puts trucks that run alike in the same group', () => {
    const out = telematicsClusters(fleet);
    const group = Object.fromEntries(out.points.map((p) => [p.registrationNumber, p.group]));
    expect(group.A1).toBe(group.A5);
    expect(group.B1).toBe(group.B4);
    expect(group.C1).toBe(group.C4);
    expect(new Set([group.A1, group.B1, group.C1]).size).toBe(3);
  });

  it('flags a truck far from its own group', () => {
    const out = telematicsClusters(fleet);
    const odd = out.points.find((p) => p.registrationNumber === 'ODD');
    expect(odd.outlier).toBe(true);
    expect(out.points.filter((p) => p.outlier).map((p) => p.registrationNumber)).toEqual(['ODD']);
  });

  it('describes each group by its trucks’ average km/L and distance, lowest km/L first', () => {
    const out = telematicsClusters(fleet);
    expect(out.groups.map((g) => g.size).reduce((a, b) => a + b, 0)).toBe(14);
    const kmpl = out.groups.map((g) => g.kmPerL);
    expect([...kmpl].sort((a, b) => a - b)).toEqual(kmpl);
    expect(out.groups.at(-1).kmPerL).toBeCloseTo(5.05, 1);
  });

  it('leaves out trucks that ran too little, and gives the same answer every time', () => {
    const a = telematicsClusters(fleet);
    expect(a.excluded).toBe(1);
    expect(telematicsClusters(fleet)).toEqual(a);
  });

  it('does not group or flag when too few trucks are measured', () => {
    const out = telematicsClusters(fleet.slice(0, 5));
    expect(out.groups).toHaveLength(1);
    expect(out.points.some((p) => p.outlier)).toBe(false);
  });
});
