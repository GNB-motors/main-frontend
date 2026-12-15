import { describe, it, expect, vi, beforeEach } from 'vitest';

const { request } = vi.hoisted(() => ({ request: vi.fn(async () => ({ data: { data: {} } })) }));
vi.mock('../../utils/axiosConfig', () => ({ default: { request } }));

import { saveLadder, fetchLadder, runAction } from './PapersService';
import { saveSettings, rejectEwb, fetchPosition } from '../GstPosition/GstPositionService';

const keyOf = (call) => call[0].headers?.['Idempotency-Key'];

describe('every write to /api/ops/v1 carries an Idempotency-Key (the router refuses it otherwise)', () => {
  beforeEach(() => request.mockClear());

  it('papers writes send a key, reads do not', async () => {
    await saveLadder({ expiryLadderMinutes: [90, 45, 15], rejectLadderHours: [24, 6, 1] });
    await runAction({ method: 'POST', path: '/etp/passes/l1/p1/extended' }, { newValidUpto: 'x' });
    await fetchLadder();

    const [save, action, read] = request.mock.calls;
    expect(keyOf(save)).toBeTruthy();
    expect(keyOf(action)).toBeTruthy();
    expect(keyOf(save)).not.toBe(keyOf(action));
    expect(keyOf(read)).toBeUndefined();
  });

  it('gst and e-way bill writes send a key, reads do not', async () => {
    await saveSettings([{ fy: '2026-27', option: 'FCM_5' }]);
    await rejectEwb('ewb-1', 'wrong goods');
    await fetchPosition('2026-11');

    const [save, reject, read] = request.mock.calls;
    expect(keyOf(save)).toBeTruthy();
    expect(keyOf(reject)).toBeTruthy();
    expect(keyOf(read)).toBeUndefined();
  });
});
