import { beforeEach, describe, expect, it, vi } from 'vitest';
import IdlingConsoleService from './IdlingConsoleService.js';
import { allIdleHistory } from './allIdleHistory.js';

vi.mock('./IdlingConsoleService.js', () => ({ default: { getHistory: vi.fn() } }));

const serve = (total) =>
  IdlingConsoleService.getHistory.mockImplementation(async ({ page, limit }) => ({
    data: Array.from({ length: Math.min(limit, total - (page - 1) * limit) }, (_, i) => ({
      _id: `stop-${(page - 1) * limit + i}`,
    })),
    meta: { total, totalPages: Math.ceil(total / limit) },
  }));

describe('allIdleHistory', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads every page, not only the first 500 stops', async () => {
    serve(868);
    const { rows, truncated } = await allIdleHistory({ from: 'a', to: 'b' });
    expect(rows).toHaveLength(868);
    expect(rows[867]._id).toBe('stop-867');
    expect(truncated).toBe(false);
    expect(IdlingConsoleService.getHistory).toHaveBeenCalledTimes(9);
  });

  it('asks once for a short list and keeps a stop that comes twice once', async () => {
    serve(40);
    expect((await allIdleHistory({})).rows).toHaveLength(40);
    expect(IdlingConsoleService.getHistory).toHaveBeenCalledTimes(1);
    IdlingConsoleService.getHistory.mockResolvedValue({
      data: [{ _id: 'same' }],
      meta: { totalPages: 2 },
    });
    expect((await allIdleHistory({})).rows).toHaveLength(1);
  });

  it('says so when even the safety limit is passed', async () => {
    serve(10050);
    const { rows, truncated } = await allIdleHistory({});
    expect(rows).toHaveLength(10000);
    expect(truncated).toBe(true);
  });
});
