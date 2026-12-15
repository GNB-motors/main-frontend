import { act, render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const svc = vi.hoisted(() => ({
  accept: vi.fn(async () => ({})),
  reject: vi.fn(async () => ({})),
  retype: vi.fn(async () => ({})),
  reopen: vi.fn(async () => ({})),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('./PlaceIntelligenceService', () => ({ default: svc }));
vi.mock('react-toastify', () => ({ toast }));
vi.mock('../../../components/ui/confirmContext', () => ({ useConfirm: () => vi.fn() }));

const { default: useSiteAnswer } = await import('./useSiteAnswer');
const { canReopen } = await import('./model/siteSummary.js');
const site = { _id: 's1', status: 'PROPOSED', name: 'Spot' };
beforeEach(() => vi.clearAllMocks());

describe('useSiteAnswer', () => {
  it('sends the size with the answer, and Undo puts the place back', async () => {
    const done = vi.fn();
    const { result } = renderHook(() => useSiteAnswer(done));
    await act(() => result.current.accept(site, 'PARKING', 'Yard', { radiusM: 250 }));
    expect(svc.accept.mock.calls[0][0]).toEqual({
      id: 's1',
      siteType: 'PARKING',
      name: 'Yard',
      radiusM: 250,
    });
    render(toast.success.mock.calls[0][0]);
    await act(async () => screen.getByRole('button', { name: 'Undo' }).click());
    expect(svc.reopen).toHaveBeenCalledWith({ id: 's1' });
    expect(done).toHaveBeenCalledTimes(2);
  });

  it('a new size on a confirmed place is an accept, not a retype that would drop it', async () => {
    const { result } = renderHook(() => useSiteAnswer(vi.fn()));
    const confirmed = { ...site, status: 'CONFIRMED' };
    await act(() => result.current.accept(confirmed, 'PARKING', undefined, { radiusM: 90 }));
    expect(svc.retype).not.toHaveBeenCalled();
    expect(svc.accept.mock.calls[0][0]).toEqual({ id: 's1', siteType: 'PARKING', radiusM: 90 });
  });

  it('offers no way back for a declared warehouse, an ERP point or an open question', () => {
    expect(canReopen(site)).toBe(false);
    expect(canReopen({ ...site, status: 'CONFIRMED' })).toBe(true);
    expect(canReopen({ ...site, status: 'REJECTED' })).toBe(true);
    expect(canReopen({ ...site, status: 'CONFIRMED', legacy: { vehicleWarehouseId: 'w1' } })).toBe(
      false,
    );
    expect(canReopen({ ...site, status: 'CONFIRMED', origins: ['ERP_DECLARED'] })).toBe(false);
  });
});
