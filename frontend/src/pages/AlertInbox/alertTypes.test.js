import { describe, expect, it } from 'vitest';
import {
  alertType,
  alertTypeMeta,
  groupByType,
  quickCounts,
  sortAlertsByPriority,
} from './alertTypes';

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

  it('sorts flat alerts by priority and resolves topic metadata', () => {
    const sorted = sortAlertsByPriority([
      item('i1', 'IDLING', 'info'),
      item('s1', 'SOS', 'critical'),
      item('c1', 'TYRE', 'caution'),
    ]);
    expect(sorted.map((i) => i.id)).toEqual(['s1', 'c1', 'i1']);
    expect(alertTypeMeta(sorted[0]).label).toBe('Safety and driving');
  });
});
