import { describe, expect, it } from 'vitest';
import { headerTiles, locationOf, noticeText } from './vehicleHeaderModel';
import { serviceState } from './vehicle360Logic';
import { fluidLevels } from './panels/overview/referenceOverviewModel';

const HOUR = 3600000;
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString();

/** A box that sends location, speed and key only. */
const GPS_ONLY = {
  position: 'OK',
  speed: 'OK',
  ignition: 'OK',
  odometer: 'NEVER_SENT',
  fuel: 'NEVER_SENT',
  def: 'NEVER_SENT',
  battery: 'NEVER_SENT',
  engineHours: 'NEVER_SENT',
  service: 'NEVER_SENT',
};
const ENGINE = Object.fromEntries(Object.keys(GPS_ONLY).map((signal) => [signal, 'OK']));
const overview = {
  odometer: { value: 120500, at: ago(2) },
  fuel: { percent: 40, litres: 160, at: ago(2) },
  def: { percent: 20, litres: 12, at: ago(2) },
};
const tilesOf = ({ signals = null, prediction = null, read = overview } = {}) => {
  const [fuel, def] = fluidLevels(read, null, null, null);
  const service = serviceState(prediction, null);
  return headerTiles({ signals, overview: read, fuel, def, service, documents: [], driver: null });
};
const labels = (tiles) => tiles.map((tile) => tile.label);
const tile = (tiles, label) => tiles.find((t) => t.label === label);

describe('the tiles of the header card', () => {
  it('shows no tile for a reading the box never sent', () => {
    expect(labels(tilesOf({ signals: GPS_ONLY, read: {} }))).toEqual([
      'Documents',
      'Assigned driver',
    ]);
  });

  it('keeps Next service when somebody entered a service record', () => {
    const prediction = { kmUntilDue: null, daysUntilDue: 12, risk: 'OK' };
    expect(labels(tilesOf({ signals: GPS_ONLY, read: {}, prediction }))).toContain('Next service');
  });

  it('shows a late reading with its value and time', () => {
    const read = { ...overview, fuel: { percent: 40, litres: 160, at: ago(72) } };
    const diesel = tile(tilesOf({ signals: { ...ENGINE, fuel: 'LATE' }, read }), 'Diesel · sensor');
    expect(diesel).toMatchObject({ value: '160 L', late: true });
    expect(diesel.note).toMatch(/^Read 3/);
  });

  it('says "Not working" for a sensor that stands still while the truck drives', () => {
    const tiles = tilesOf({
      signals: { ...ENGINE, fuel: 'NOT_BELIEVED', odometer: 'NOT_BELIEVED' },
    });
    expect(tile(tiles, 'Diesel · sensor')).toMatchObject({ value: 'Not working', pct: null });
    // The distance to the next service is counted from that same odometer.
    expect(tile(tiles, 'Next service')).toMatchObject({ value: '—', note: 'Odometer not working' });
  });

  it('shows every tile when the backend does not say what the box sends', () => {
    expect(labels(tilesOf({ read: {} }))).toHaveLength(6);
  });
});

describe('the line above the truck', () => {
  const view = { lastFixAt: new Date() };

  it('says once what the box sends, and nothing about a fuel sensor it does not have', () => {
    const text = noticeText({ signals: GPS_ONLY, view, fuel: { at: null }, documents: [{}] });
    expect(text).toMatch(/This GPS box sends location, speed and key only\.$/);
    expect(text).not.toMatch(/fuel sensor/i);
  });

  it('keeps the time of the fuel sensor for a truck that has one', () => {
    const text = noticeText({ signals: ENGINE, view, fuel: { at: ago(2) }, documents: [{}] });
    expect(text).toMatch(/Fuel sensor last reported/);
    expect(text).not.toMatch(/GPS box/);
  });
});

it('names the place before it falls back to coordinates', () => {
  const position = { latitude: 23.5, longitude: 87.25 };
  expect(locationOf({ ...position, area: 'Test Plant' })).toBe('Test Plant');
  expect(locationOf(position)).toBe('23.5000, 87.2500');
  expect(locationOf(null)).toBeNull();
});
