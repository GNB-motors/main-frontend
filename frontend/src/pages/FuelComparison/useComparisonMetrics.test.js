import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import useComparisonMetrics from './useComparisonMetrics';

describe('fuel comparison totals', () => {
  it('leaves a row without telematics fuel out of the totals', () => {
    const records = [
      { _id: '1', billFuelConsumed: 100, fleetEdgeFuelConsumed: 95, status: 'MATCHED' },
      { _id: '2', billFuelConsumed: 80, fleetEdgeFuelConsumed: null, status: 'NO_DATA' },
    ];
    const { result } = renderHook(() => useComparisonMetrics(records, {}));
    expect(result.current.kpiMetrics.totalBilled).toBe(180);
    expect(result.current.kpiMetrics.totalTelematics).toBe(95);
    expect(result.current.kpiMetrics.withoutDataCount).toBe(1);
  });

  it('has no telematics total when no row carries the reading', () => {
    const records = [
      { _id: '1', billFuelConsumed: 100, fleetEdgeFuelConsumed: null, status: 'NO_DATA' },
    ];
    const { result } = renderHook(() => useComparisonMetrics(records, {}));
    expect(result.current.kpiMetrics.totalTelematics).toBeNull();
    expect(result.current.kpiMetrics.withoutDataCount).toBe(1);
  });
});
