import { describe, expect, it } from 'vitest';
import { historyQuery } from './historyQuery';

describe('historyQuery', () => {
  it('sends IST day boundaries and leaves out empty filters', () => {
    expect(historyQuery({ from: '2026-11-01', to: '2026-11-29' }, null)).toEqual({
      limit: 25,
      from: '2026-10-31T18:30:00.000Z',
      to: '2026-11-29T18:29:59.999Z',
    });
    expect(historyQuery({ vehicleId: 'v1' }, 'abc', 10)).toEqual({
      limit: 10,
      vehicleId: 'v1',
      cursor: 'abc',
    });
  });
});
