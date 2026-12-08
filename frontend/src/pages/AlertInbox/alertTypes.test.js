import { describe, expect, it } from 'vitest';
import { alertType, groupByType, kindsOf, quickCounts } from './alertTypes';

const item = (id, condition, severity = 'caution', label = condition) => ({
  id,
  condition,
  severity,
  label,
});

describe('alertTypes', () => {
  it('puts each condition under its type and an unknown one under Other', () => {
    expect(alertType(item('a', 'FUEL_RISK'))).toBe('fuel');
    expect(alertType(item('b', 'IDLING'))).toBe('idling');
    expect(alertType(item('c', 'SOMETHING_NEW'))).toBe('other');
  });

  it('counts the chips by priority and by type', () => {
    const counts = quickCounts([
      item('a', 'FUEL_RISK', 'critical'),
      item('b', 'GAUGE_FAULT'),
      item('c', 'IDLING', 'info'),
    ]);
    expect(counts.all).toBe(3);
    expect(counts.priority).toEqual({ critical: 1, caution: 1, info: 1 });
    expect(counts.type).toEqual({ fuel: 2, idling: 1 });
  });

  it('orders groups by their most urgent item, then size, critical rows first', () => {
    const groups = groupByType([
      item('i1', 'IDLING'),
      item('i2', 'IDLING'),
      item('i3', 'IDLING'),
      item('f1', 'FUEL_RISK', 'info'),
      item('s1', 'SOS', 'critical'),
      item('f2', 'GAUGE_FAULT', 'critical'),
    ]);
    expect(groups.map((g) => g.key)).toEqual(['fuel', 'safety', 'idling']);
    expect(groups[0].items.map((i) => i.id)).toEqual(['f2', 'f1']);
    expect(groups[0].critical).toBe(1);
  });

  it('lists the kinds inside a type, critical kind first, then the bigger one', () => {
    const kinds = kindsOf([
      item('a', 'FUEL_RISK', 'caution', 'Fuel change to check'),
      item('b', 'FUEL_RISK', 'caution', 'Fuel change to check'),
      item('c', 'GAUGE_FAULT', 'critical', 'Fuel gauge to check'),
      item('d', 'LEVEL_DROP_PARKED', 'caution', 'Fuel level moved while parked'),
    ]);
    expect(kinds.map((k) => [k.label, k.count, k.critical])).toEqual([
      ['Fuel gauge to check', 1, 1],
      ['Fuel change to check', 2, 0],
      ['Fuel level moved while parked', 1, 0],
    ]);
  });
});
