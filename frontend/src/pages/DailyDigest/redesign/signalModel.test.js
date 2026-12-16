import { describe, expect, it } from 'vitest';
import { signalBreakdown } from './signalModel';

describe('signalBreakdown', () => {
  it('counts every distinct truck across the live list and the never-reported list', () => {
    const out = signalBreakdown({
      vehicles: [
        { plate: 'WB11K9162', status: 'moving' },
        { plate: 'WB11J7362', status: 'offline' },
        { plate: 'WB11F6662', status: 'offline' },
      ],
      neverReported: [{ reg: 'WB11F7862' }, { reg: 'WB11J7362' }],
    });
    expect(out.total).toBe(4);
    expect(out.darkNow).toBe(1);
    expect(out.never).toBe(2);
    expect(out.noSignal).toBe(3);
  });

  it('says nothing is wrong when every truck reports', () => {
    const out = signalBreakdown({
      vehicles: [{ plate: 'WB11K9162', status: 'moving' }],
      neverReported: [],
    });
    expect(out.noSignal).toBe(0);
  });

  it('adds a never-reported truck that is not in the live list to the total', () => {
    const out = signalBreakdown({
      vehicles: [{ plate: 'WB11K9162', status: 'moving' }],
      neverReported: [{ reg: 'WB11F7862' }],
    });
    expect(out.total).toBe(2);
    expect(out.darkNow).toBe(0);
    expect(out.never).toBe(1);
    expect(out.noSignal).toBe(1);
  });

  it('counts a live truck that never reported as never, not as dark', () => {
    const out = signalBreakdown({
      vehicles: [{ plate: 'WB11J7362', status: 'offline' }],
      neverReported: [{ reg: 'WB11J7362' }],
    });
    expect(out.total).toBe(1);
    expect(out.darkNow).toBe(0);
    expect(out.never).toBe(1);
    expect(out.noSignal).toBe(1);
  });

  it('treats plates that differ only in case or spacing as the same truck', () => {
    const out = signalBreakdown({
      vehicles: [
        { plate: 'WB 11 K 9162', status: 'offline' },
        { plate: 'wb11k9162', status: 'offline' },
      ],
      neverReported: [{ reg: 'WB11K9162' }, { reg: 'wb 11 k 9162' }],
    });
    expect(out.total).toBe(1);
    expect(out.darkNow).toBe(0);
    expect(out.never).toBe(1);
    expect(out.noSignal).toBe(1);
  });
});
