import { beforeEach, describe, expect, it, vi } from 'vitest';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../utils/axiosConfig', () => ({ default: { request } }));

import { fetchWholeBoard } from './PapersService';

describe('fetchWholeBoard', () => {
  beforeEach(() => {
    request.mockReset();
  });

  it('keeps a paper at risk that the capped answer left out, and lists none twice', async () => {
    request.mockImplementation(async ({ params }) => ({
      data: {
        data: {
          items: (params.state ? ['risk', 'both'] : ['old', 'both']).map((id) => ({ id })),
          asOf: '2026-12-05T10:00:00Z',
        },
      },
    }));
    const board = await fetchWholeBoard({ branchId: 'b1' });
    expect(board.items.map((item) => item.id)).toEqual(['old', 'both', 'risk']);
    expect(request.mock.calls.map(([call]) => call.params)).toEqual([
      { branchId: 'b1' },
      { branchId: 'b1', state: 'AT_RISK' },
    ]);
  });
});
