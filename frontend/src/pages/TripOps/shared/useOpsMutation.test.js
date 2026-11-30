import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useOpsMutation } from './useOpsMutation';

const keyOf = (fn, call) => fn.mock.calls[call][1].idempotencyKey;

async function attempt(result, payload) {
  await act(async () => {
    await result.current.mutate(payload).catch(() => {});
  });
}

describe('useOpsMutation', () => {
  it('sends the same key again when a save that failed is retried', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('timeout of 15000ms exceeded'))
      .mockResolvedValueOnce({ _id: 'c1' });
    const { result } = renderHook(() => useOpsMutation(fn));
    await attempt(result, { amount: 500 });
    await attempt(result, { amount: 500 });
    expect(keyOf(fn, 0)).toEqual(expect.any(String));
    expect(keyOf(fn, 1)).toBe(keyOf(fn, 0));
  });

  it('starts a new key only after a save succeeds', async () => {
    const fn = vi.fn().mockResolvedValue({ _id: 'c1' });
    const { result } = renderHook(() => useOpsMutation(fn));
    await attempt(result, { amount: 500 });
    await attempt(result, { amount: 700 });
    expect(keyOf(fn, 1)).not.toBe(keyOf(fn, 0));
  });

  it('keeps a key per record when one list writes to several', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});
    const { result } = renderHook(() => useOpsMutation(fn, { scopeOf: (p) => p.id }));
    await attempt(result, { id: 'ewb-1' });
    await attempt(result, { id: 'ewb-2' });
    await attempt(result, { id: 'ewb-1' });
    expect(keyOf(fn, 1)).not.toBe(keyOf(fn, 0));
    expect(keyOf(fn, 2)).toBe(keyOf(fn, 0));
  });

  it('gives a new form its own key', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Network Error'));
    const first = renderHook(() => useOpsMutation(fn));
    await attempt(first.result, { amount: 500 });
    first.unmount();
    const second = renderHook(() => useOpsMutation(fn));
    await attempt(second.result, { amount: 500 });
    expect(keyOf(fn, 1)).not.toBe(keyOf(fn, 0));
  });
});
