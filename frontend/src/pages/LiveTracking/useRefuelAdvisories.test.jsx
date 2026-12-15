import { afterEach, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import useRefuelAdvisories from './useRefuelAdvisories';
import { RefuelAdvisoryService } from '../RefuelAdvisory/RefuelAdvisoryService';

vi.mock('../RefuelAdvisory/RefuelAdvisoryService', () => ({
  RefuelAdvisoryService: { getAdvisories: vi.fn() },
}));

afterEach(() => vi.useRealTimers());

it('refreshes one shared fleet read every minute and stops after unmounting', async () => {
  vi.useFakeTimers();
  RefuelAdvisoryService.getAdvisories
    .mockResolvedValueOnce({ advisories: [{ registrationNumber: 'TEST01', status: 'OK' }] })
    .mockResolvedValue({ advisories: [{ registrationNumber: 'TEST01', status: 'CRITICAL' }] });
  const { result, unmount } = renderHook(() => useRefuelAdvisories(true));
  await act(async () => {});
  expect(result.current.data.advisories[0].status).toBe('OK');
  expect(RefuelAdvisoryService.getAdvisories).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(result.current.data.advisories[0].status).toBe('CRITICAL');
  expect(RefuelAdvisoryService.getAdvisories).toHaveBeenCalledTimes(2);
  unmount();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(RefuelAdvisoryService.getAdvisories).toHaveBeenCalledTimes(2);
});
