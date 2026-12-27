import { describe, expect, it } from 'vitest';
import telematicsDistance from './telematicsDistance';

const texts = (row) => telematicsDistance(row).notes.map((note) => note.text);

describe('telematicsDistance', () => {
  it('reads the odometer of a normal truck without a note', () => {
    expect(
      telematicsDistance({
        hasData: true,
        distanceKm: 1200,
        odometerKm: 1200,
        gpsKm: 1150,
        distanceSource: 'ODOMETER',
      }),
    ).toEqual({ value: 1200, approx: false, notes: [] });
  });

  it('shows GPS km for a truck without an odometer, never a false 0', () => {
    const out = telematicsDistance({
      hasData: true,
      distanceKm: 736,
      odometerKm: null,
      gpsKm: 736,
      distanceSource: 'GPS',
      odometerFrozenDays: 21,
    });
    expect(out.value).toBe(736);
    expect(out.approx).toBe(true);
    expect(out.notes[0]).toMatchObject({ text: 'odometer not working', warn: true });
  });

  it('says the km of silent spells and the days without data', () => {
    const row = { hasData: true, distanceKm: 1791, silentKm: 633.4, emptyDays: 4 };
    expect(texts(row)).toEqual(['+633 km not reported', 'no data on 4 days']);
    expect(texts({ hasData: false, distanceKm: null, emptyDays: 30 })).toEqual([]);
  });

  it('warns when GPS and odometer disagree', () => {
    const [note] = telematicsDistance({ distanceKm: 1000, odometerKm: 1000, gpsKm: 500 }).notes;
    expect(note).toMatchObject({ text: 'check', detail: 'GPS and odometer differ by 50%' });
  });

  it('keeps the odometer figure of an older backend', () => {
    expect(telematicsDistance({ odometerKm: 320 })).toMatchObject({ value: 320, notes: [] });
    expect(telematicsDistance({ odometerKm: null }).value).toBeNull();
  });
});
