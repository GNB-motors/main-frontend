import { describe, expect, it } from 'vitest';
import { signalBreakdown } from './signalModel';

describe('signalBreakdown', () => {
  it('counts dark trucks and trucks that never reported, without counting one twice', () => {
    const out = signalBreakdown({
      vehicles: [
        { plate: 'WB11K9162', status: 'moving' },
        { plate: 'WB11J7362', status: 'offline' },
        { plate: 'WB11F6662', status: 'offline' },
      ],
      neverReported: [{ reg: 'WB11F7862' }, { reg: 'WB11J7362' }],
    });
    expect(out.total).toBe(3);
    expect(out.darkNow).toBe(2);
    expect(out.never).toBe(1);
    expect(out.noSignal).toBe(3);
  });

  it('says nothing is wrong when every truck reports', () => {
    const out = signalBreakdown({
      vehicles: [{ plate: 'WB11K9162', status: 'moving' }],
      neverReported: [],
    });
    expect(out.noSignal).toBe(0);
  });
});
