import { describe, it, expect } from 'vitest';
import {
  readEta,
  readLegs,
  legText,
  confidenceEvidenceText,
  durationText,
  timeIst,
  CONFIDENCE_LABEL,
} from './predictiveEtaFormat';

/**
 * The rules that make this a prediction and not a fact.
 *
 * Each test here is a way the UI could have lied. If any of them starts failing,
 * a manager is about to read a number as a fact.
 */

const MEASURED = {
  status: 'MEASURED',
  predictedArrivalAt: '2026-10-23T11:30:00.000Z',
  predictedRemainingHours: 4.2,
  bandStartAt: '2026-10-23T11:05:00.000Z',
  bandEndAt: '2026-10-23T12:20:00.000Z',
  destination: {
    prediction: { siteId: 'site-1', name: 'Rajpura' },
    confidence: 'HIGH',
    basis: 'OWN_HABIT',
    evidence: { ownArrivals: 12, share: 0.86 },
  },
  confidence: { level: 'HIGH', parts: [{ part: 'legSpeed', level: 'HIGH' }] },
  legs: [
    {
      index: 0,
      roadClass: 'city',
      lengthMetres: 12000,
      learned: true,
      hours: 0.3,
      medianKph: 40,
      sampleCount: 214,
    },
    {
      index: 1,
      roadClass: 'motorway',
      lengthMetres: 48000,
      learned: true,
      hours: 0.8,
      medianKph: 60,
      sampleCount: 900,
    },
  ],
  evidence: { destination: { ownArrivals: 12, share: 0.86 } },
  reason: null,
};

describe('readEta', () => {
  it('shows the time only when the backend measured one', () => {
    const eta = readEta(MEASURED);
    expect(eta.shown).toBe(true);
    expect(eta.time).toBe(timeIst(MEASURED.predictedArrivalAt));
    expect(eta.time).not.toBeNull();
    expect(eta.window).toContain('IST');
  });

  it('always carries a confidence label and never prints a bare time', () => {
    const eta = readEta(MEASURED);
    expect(eta.confidenceText).toBe(CONFIDENCE_LABEL.HIGH);
    // shown === false means the caller has no time to render at all.
    expect(eta.shown).toBe(true);
  });

  it('shows nothing when there is not enough evidence, and says why in words', () => {
    const eta = readEta({
      status: 'NOT_ENOUGH_EVIDENCE',
      reason: 'no measured speed for this org on city roads LADEN yet — not enough evidence',
      legs: [{ roadClass: 'city', lengthMetres: 12000, learned: false, hours: null, reason: 'no measured speed' }],
    });
    expect(eta.shown).toBe(false);
    expect(eta.time).toBeNull();
    expect(eta.window).toBeNull();
    expect(eta.headline).toBe('Not enough evidence yet');
    expect(eta.reason).toMatch(/not enough evidence/i);
  });

  it('shows nothing when the feature is off, rather than hiding it', () => {
    const eta = readEta({ status: 'DISABLED', reason: 'ETA_V2_ENABLED is off' });
    expect(eta.shown).toBe(false);
    expect(eta.headline).toBe('Predictive ETA is off');
    expect(eta.reason).toBeTruthy();
  });

  it('survives an empty, null or malformed payload without inventing anything', () => {
    for (const payload of [null, undefined, {}, { status: 'NO_CORRIDOR' }]) {
      const eta = readEta(payload);
      expect(eta.shown).toBe(false);
      expect(eta.time).toBeNull();
      expect(eta.confidence).toBe('NONE');
    }
  });

  it('will not show a time without an arrival time, even if the status claims MEASURED', () => {
    const eta = readEta({ ...MEASURED, predictedArrivalAt: null });
    expect(eta.shown).toBe(false);
    expect(eta.time).toBeNull();
  });
});

describe('legs', () => {
  it('reports each leg with the measurement behind it', () => {
    const legs = readLegs(MEASURED.legs);
    expect(legs).toHaveLength(2);
    expect(legs[0].roadClass).toBe('city');
    expect(legs[0].lengthKm).toBeCloseTo(12);
    expect(legText(legs[0])).toContain('city');
    expect(legText(legs[0])).toContain('40 km/h measured');
    expect(legText(legs[1])).toContain('60 km/h measured');
  });

  it('keeps an unpriced leg and its reason instead of hiding the gap', () => {
    const legs = readLegs([
      { roadClass: 'living_street', lengthMetres: 800, learned: false, hours: null, reason: 'no measured speed' },
    ]);
    expect(legs[0].learned).toBe(false);
    expect(legText(legs[0])).toMatch(/no measured speed/);
  });
});

describe('confidence evidence', () => {
  it('names the counts behind a habit', () => {
    const text = confidenceEvidenceText(readEta(MEASURED));
    expect(text).toMatch(/12 of this truck's own past runs/);
    expect(text).toMatch(/86%/);
    expect(text).toMatch(/speeds measured from 1114 of your own matched drives/);
  });

  it('says a booked trip is a decision, not a habit', () => {
    const text = confidenceEvidenceText(
      readEta({ ...MEASURED, destination: { basis: 'PLACE_INTENT', evidence: {}, prediction: { name: 'X' } } }),
    );
    expect(text).toMatch(/booked trip/);
  });

  it('says nothing at all when there is no measurement to support', () => {
    expect(confidenceEvidenceText(readEta({ status: 'NO_CORRIDOR' }))).toBeNull();
  });
});

describe('formatting', () => {
  it('renders a duration in hours and minutes', () => {
    expect(durationText(4.2)).toBe('4 h 12 m');
    expect(durationText(1)).toBe('1 h');
    expect(durationText(0.5)).toBe('30 m');
    expect(durationText(null)).toBeNull();
    expect(durationText(NaN)).toBeNull();
  });

  it('formats IST times and rejects junk', () => {
    expect(timeIst('2026-10-23T11:30:00.000Z')).toMatch(/\d/);
    expect(timeIst(null)).toBeNull();
    expect(timeIst('not a date')).toBeNull();
  });
});