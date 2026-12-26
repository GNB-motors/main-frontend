import { describe, expect, it } from 'vitest';
import { missingSignalsText, neverSent, notWorking, sendsEngineData } from './vehicleSignals.js';

const all = (state, over = {}) => ({
  position: state,
  speed: state,
  ignition: state,
  odometer: state,
  fuel: state,
  def: state,
  battery: state,
  engineHours: state,
  service: state,
  ...over,
});

describe('vehicleSignals', () => {
  it('knows nothing without a map: nothing is hidden', () => {
    expect(neverSent(null, 'fuel')).toBe(false);
    expect(notWorking(undefined, 'fuel')).toBe(false);
    expect(sendsEngineData(null)).toBe(null);
    expect(missingSignalsText(null)).toBe(null);
  });

  it('says what a location-only box sends', () => {
    const signals = all('NEVER_SENT', { position: 'OK', speed: 'OK', ignition: 'LATE' });
    expect(neverSent(signals, 'fuel')).toBe(true);
    expect(sendsEngineData(signals)).toBe(false);
    expect(missingSignalsText(signals)).toBe('This GPS box sends location, speed and key only');
  });

  it('names the one missing sensor of a box that sends engine data', () => {
    const signals = all('OK', { battery: 'NEVER_SENT' });
    expect(sendsEngineData(signals)).toBe(true);
    expect(missingSignalsText(signals)).toBe('This GPS box does not send battery');
    expect(missingSignalsText(all('OK'))).toBe(null);
  });

  it('a late or frozen signal is not a missing one', () => {
    const signals = all('OK', { fuel: 'LATE', odometer: 'NOT_BELIEVED' });
    expect(neverSent(signals, 'fuel')).toBe(false);
    expect(notWorking(signals, 'odometer')).toBe(true);
    expect(missingSignalsText(signals)).toBe(null);
  });

  it('a box that sent nothing at all', () => {
    expect(missingSignalsText(all('NEVER_SENT'))).toBe('This GPS box has not sent any reading');
  });
});
