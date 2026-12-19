import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import usePlaceEditor from './usePlaceEditor.js';

const noop = () => {};
function setup() {
  return renderHook(() =>
    usePlaceEditor({
      confirm: vi.fn(),
      focusOn: noop,
      tab: 'places',
      setTab: noop,
      setSelectedId: noop,
      loadPlaces: vi.fn(),
      loadFuel: vi.fn(),
    }),
  );
}

describe('usePlaceEditor — inline validation (touched)', () => {
  it('hides a field error until that field is blurred, then shows it', () => {
    const { result } = setup();
    act(() => result.current.startAdd('ZONE'));
    // Fresh draft: name and pin are both invalid, but nothing is touched yet.
    expect(result.current.draftErrors).toEqual({});

    act(() => result.current.markTouched('name'));
    expect(result.current.draftErrors.name).toBeTruthy();
    // The untouched pin error stays hidden until it is touched or Save runs.
    expect(result.current.draftErrors.shape).toBeUndefined();
  });

  it('clears touched state when a new draft starts', () => {
    const { result } = setup();
    act(() => result.current.startAdd('ZONE'));
    act(() => result.current.markTouched('name'));
    expect(result.current.draftErrors.name).toBeTruthy();

    act(() => result.current.startAdd('ZONE'));
    expect(result.current.draftErrors).toEqual({});
  });
});
