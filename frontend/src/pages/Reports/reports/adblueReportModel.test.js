import { describe, expect, it } from 'vitest';
import {
  adblueExportColumns,
  adblueExportRow,
  adblueKpis,
  adblueNote,
  fillsCell,
  isTankLow,
  loggedCell,
  readingCell,
  statusOf,
  tankCell,
  usedCell,
} from './adblueReportModel';

const NOW = new Date('2027-01-02T12:00:00.000Z').getTime();

const row = (over = {}) => ({
  vehicleId: 'v1',
  registrationNumber: 'XX00AA0001',
  model: 'Model A',
  recordedLitres: 0,
  recordedAmount: 0,
  additionCount: 0,
  lastAdditionAt: null,
  telemetryConsumedLitres: 41.5,
  telemetryHours: 714,
  defUseReported: true,
  sensorFillLitres: 39.5,
  sensorFillCount: 2,
  lastSensorFillAt: '2026-12-16T15:52:35.000Z',
  sensorFillsFrom: null,
  currentDefLevel: 59,
  currentDefLitres: null,
  lastSyncedAt: '2027-01-02T10:00:00.000Z',
  isFresh: true,
  tankLow: false,
  status: 'OK',
  ...over,
});

const summary = (over = {}) => ({
  totalRecordedLitres: 0,
  totalRecordedAmount: 0,
  loggedVehicleCount: 0,
  totalSensorFillLitres: 5271.3,
  sensorFillVehicleCount: 127,
  sensorFillCount: 228,
  lowTankCount: 0,
  totalTelemetryConsumedLitres: 4450.5,
  telemetryVehicleCount: 127,
  unreportedUseVehicleCount: 40,
  freshLiveVehicleCount: 109,
  reviewCount: 0,
  averageCurrentDefLevel: 75.19,
  ...over,
});

describe('usedCell', () => {
  it('shows what the counter measured', () => {
    const cell = usedCell(row());
    expect(cell.text).toBe('41.5');
    expect(cell.details).toContain('714 hours of readings');
  });

  it('is a dash, not 0, for a truck whose counter does not report', () => {
    const cell = usedCell(row({ telemetryConsumedLitres: 0, defUseReported: false }));
    expect(cell.text).toBe('—');
    expect(cell.missing).toBe(true);
    expect(cell.details.join(' ')).toMatch(/missing, not zero/);
  });

  it('keeps a 0 the counter reported, and says when it cannot be judged', () => {
    const judged = usedCell(row({ telemetryConsumedLitres: 0, defUseReported: true }));
    expect(judged.text).toBe('0');
    expect(judged.details.join(' ')).not.toMatch(/too little diesel/);
    const unjudged = usedCell(row({ telemetryConsumedLitres: 0, defUseReported: null }));
    expect(unjudged.text).toBe('0');
    expect(unjudged.details.join(' ')).toMatch(/too little diesel/);
  });

  it('is a dash when the truck sent no use reading', () => {
    expect(usedCell(row({ telemetryConsumedLitres: null })).missing).toBe(true);
  });
});

describe('fillsCell', () => {
  it('shows the litres with the fill count and the last fill', () => {
    const cell = fillsCell(row());
    expect(cell.text).toBe('39.5');
    expect(cell.details[0]).toBe('2 fills seen by the tank sensor');
    expect(cell.details[1]).toMatch(/^Last fill 16 Dec/);
    expect(cell.warn).toBe(false);
  });

  it('is a measured 0 when the sensor was read and saw no fill', () => {
    const cell = fillsCell(
      row({ sensorFillLitres: 0, sensorFillCount: 0, lastSensorFillAt: null }),
    );
    expect(cell.text).toBe('0');
    expect(cell.missing).toBeUndefined();
  });

  it('is a dash for a truck with no DEF tank readings', () => {
    const cell = fillsCell(row({ sensorFillLitres: null, sensorFillCount: 0 }));
    expect(cell.text).toBe('—');
    expect(cell.missing).toBe(true);
  });

  it('marks a figure that covers only part of the dates', () => {
    const cell = fillsCell(row({ sensorFillsFrom: '2026-12-18T00:00:00.000Z' }));
    expect(cell.warn).toBe(true);
    expect(cell.details.join(' ')).toMatch(/Tank readings start 18 Dec/);
  });
});

describe('loggedCell', () => {
  it('is a dash when nothing was logged: 0 L was never recorded', () => {
    const cell = loggedCell(row());
    expect(cell.text).toBe('—');
    expect(cell.details[0]).toMatch(/No AdBlue top-up was logged/);
  });

  it('shows the litres with the top-ups and the amount in the tooltip', () => {
    const cell = loggedCell(
      row({
        recordedLitres: 40,
        recordedAmount: 2600,
        additionCount: 2,
        lastAdditionAt: '2026-12-20T06:30:00.000Z',
      }),
    );
    expect(cell.text).toBe('40');
    expect(cell.details[0]).toBe('2 top-ups logged by hand');
    expect(cell.details[1]).toBe('₹2,600 paid');
    expect(cell.details[2]).toMatch(/^Last logged 20 Dec/);
  });
});

describe('tank, reading and status', () => {
  it('shows the level, with litres only when the tank size is known', () => {
    expect(tankCell(row()).text).toBe('59%');
    expect(tankCell(row({ currentDefLevel: 43.33, currentDefLitres: 26 })).text).toBe('43% · 26 L');
  });

  it('marks an old level and does not call it low', () => {
    const stale = row({ isFresh: false, tankLow: null, status: 'STALE', currentDefLevel: 9 });
    expect(tankCell(stale)).toMatchObject({ warn: true, bad: false });
    expect(statusOf(stale).label).toBe('Old reading');
    expect(readingCell(stale, NOW).warn).toBe(true);
  });

  it('says tank low on a fresh level under the limit', () => {
    const low = row({ currentDefLevel: 9, tankLow: true, status: 'REVIEW' });
    expect(tankCell(low).bad).toBe(true);
    expect(statusOf(low)).toMatchObject({ label: 'Tank low', tone: 'critical' });
  });

  it('works the low tank out itself for a server that does not send it', () => {
    const old = row({ currentDefLevel: 9, status: 'REVIEW' });
    delete old.tankLow;
    expect(isTankLow(old)).toBe(true);
    expect(isTankLow({ ...old, isFresh: false })).toBeNull();
    expect(statusOf(old).label).toBe('Tank low');
  });

  it('does not call a truck OK when it sends no tank level', () => {
    const none = row({ currentDefLevel: null, lastSyncedAt: null, isFresh: false, tankLow: null });
    expect(tankCell(none).text).toBe('—');
    expect(readingCell(none, NOW).text).toBe('—');
    expect(statusOf(none)).toMatchObject({ label: 'No tank level', tone: 'inert' });
    expect(statusOf({ ...none, status: 'NO_DATA' }).label).toBe('No reading');
  });

  it('shows how long ago the level was read', () => {
    expect(readingCell(row(), NOW).text).toBe('2h ago');
  });

  it('never shows the server’s own reason text', () => {
    const text = JSON.stringify(
      statusOf(row({ status: 'NO_DATA', statusReason: 'No FleetEdge DEF telemetry' })),
    );
    expect(text).not.toMatch(/FleetEdge/);
  });
});

describe('adblueKpis', () => {
  it('keeps the three sources apart and leaves non-reporting trucks out of the count', () => {
    const [used, fills, logged, low] = adblueKpis(summary(), { lowTankPercent: 15 });
    expect(used).toMatchObject({ value: '4,450.5 L', note: '87 trucks · 40 not reporting' });
    expect(fills).toMatchObject({ value: '5,271.3 L', note: '228 fills · 127 trucks read' });
    expect(logged).toMatchObject({ value: '—', note: 'none in these dates' });
    expect(low).toMatchObject({ value: '0', note: 'of 109 trucks with a fresh level' });
    expect(low.tone).toBeUndefined();
  });

  it('shows logged litres once a top-up is logged, and a red low-tank count', () => {
    const [, , logged, low] = adblueKpis(
      summary({
        totalRecordedLitres: 120,
        totalRecordedAmount: 7800,
        loggedVehicleCount: 3,
        lowTankCount: 2,
      }),
    );
    expect(logged).toMatchObject({ value: '120 L', note: '3 trucks · ₹7,800' });
    expect(low).toMatchObject({ value: '2', tone: 'red' });
  });

  it('is a dash, not 0 L, when no truck was read', () => {
    const [used, fills, , low] = adblueKpis(
      summary({
        totalSensorFillLitres: null,
        sensorFillVehicleCount: 0,
        sensorFillCount: 0,
        totalTelemetryConsumedLitres: null,
        telemetryVehicleCount: 0,
        unreportedUseVehicleCount: 0,
        freshLiveVehicleCount: 0,
      }),
    );
    expect(used.value).toBe('—');
    expect(fills.value).toBe('—');
    expect(low.value).toBe('—');
  });

  it('falls back to the older strip for a server with no sensor fills', () => {
    const old = { totalRecordedLitres: 0, totalTelemetryConsumedLitres: 4450.5, reviewCount: 3 };
    const kpis = adblueKpis(old);
    expect(kpis.map((k) => k.label)).toEqual([
      'DEF used',
      'Logged manually',
      'Average tank level',
      'To check',
    ]);
    expect(kpis[1].value).toBe('—');
    expect(kpis[3]).toMatchObject({ value: '3', tone: 'orange' });
  });

  it('is null before the first answer', () => {
    expect(adblueKpis(null)).toBeNull();
  });
});

describe('adblueNote', () => {
  it('says how fresh the readings are and why two columns are empty', () => {
    const note = adblueNote({ dataAsOf: '2027-01-02T10:00:00.000Z' }, summary(), NOW);
    expect(note.reading.warn).toBe(false);
    expect(note.reading.text).toMatch(/^Latest DEF reading: 2 Jan/);
    expect(note.gaps).toEqual([
      '40 trucks do not report DEF use, so DEF used is blank for them.',
      'No AdBlue top-up is logged in these dates.',
    ]);
  });

  it('warns when no truck has reported for a day', () => {
    const note = adblueNote({ dataAsOf: '2026-12-30T10:00:00.000Z' }, summary(), NOW);
    expect(note.reading.warn).toBe(true);
    expect(note.reading.text).toMatch(/No truck has sent one since\.$/);
  });

  it('says there is no reading at all', () => {
    const note = adblueNote({ dataAsOf: null }, null, NOW);
    expect(note.reading).toEqual({
      text: 'No DEF reading for these trucks in these dates.',
      warn: true,
    });
  });

  it('adds no gap lines for a server that cannot say', () => {
    const note = adblueNote({ dataAsOf: '2027-01-02T10:00:00.000Z' }, { reviewCount: 0 }, NOW);
    expect(note.gaps).toEqual([]);
    expect(adblueNote(null, null, NOW)).toBeNull();
  });
});

describe('export', () => {
  it('leaves blank what the table shows as a dash', () => {
    const sheet = adblueExportRow(row({ telemetryConsumedLitres: 0, defUseReported: false }));
    expect(sheet).toMatchObject({
      registrationNumber: 'XX00AA0001',
      usedLitres: null,
      sensorFillLitres: 39.5,
      sensorFillCount: 2,
      loggedLitres: null,
      loggedCount: null,
      loggedAmount: null,
      tankPercent: 59,
      tankLitres: null,
      status: 'OK',
    });
  });

  it('drops the sensor-fill columns for a server that does not send them', () => {
    const keys = (withFills) => adblueExportColumns(withFills).map((c) => c.key);
    expect(keys(true)).toContain('sensorFillLitres');
    expect(keys(false)).not.toContain('sensorFillLitres');
    expect(keys(false)).not.toContain('lastSensorFillAt');
    expect(keys(false)).toContain('loggedLitres');
  });
});
