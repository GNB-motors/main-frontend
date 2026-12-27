import { beforeEach, describe, expect, it, vi } from 'vitest';
import { encodePolyline6 } from '../../../../lib/polyline6';
import { L } from '../../routeHubMap';
import {
  COST_BANDS,
  COST_UNKNOWN,
  costBand,
  drawableRoutes,
  drawNetwork,
  placedEvents,
  roadsLine,
} from './networkMap.js';

const road = (points) => encodePolyline6(points.map(([lat, lng]) => ({ lat, lng })));
const A = road([
  [22.5, 88.3],
  [22.9, 88.0],
]);
const B = road([
  [23.4, 87.3],
  [23.7, 86.9],
]);
const route = (extra) => ({
  routeId: 'r1',
  origin: 'Plant A',
  destination: 'Site B',
  costPerKmInr: 34.6,
  costBand: 'LOW',
  path: { source: 'DRIVEN', segments: [A, B], km: 120 },
  ...extra,
});

describe('drawableRoutes', () => {
  it('keeps every piece of a road apart, so a gap is not drawn as a road', () => {
    const [drawn] = drawableRoutes([route()]);
    expect(drawn.lines).toHaveLength(2);
    expect(drawn.lines[0][0]).toEqual({ lat: 22.5, lng: 88.3 });
  });

  it.each([
    ['a road that is not known', { path: null }],
    ['an older backend that sends no road', { path: undefined }],
    ['a road without pieces', { path: { segments: [] } }],
    ['a piece of one point', { path: { segments: [road([[22.5, 88.3]])] } }],
  ])('leaves out %s', (_, extra) => {
    expect(drawableRoutes([route(extra)])).toEqual([]);
  });

  it('is empty without an answer', () => {
    expect(drawableRoutes(null)).toEqual([]);
  });
});

describe('costBand', () => {
  it('names the band the API sent and never guesses one', () => {
    expect(costBand(route())).toBe(COST_BANDS.LOW);
    expect(costBand(route({ costBand: null }))).toBe(COST_UNKNOWN);
    expect(costBand(route({ costBand: undefined }))).toBe(COST_UNKNOWN);
    expect(costBand(route({ costBand: 'SOMETHING_NEW' }))).toBe(COST_UNKNOWN);
  });
});

describe('placedEvents', () => {
  it('keeps the events with a place, each with its truck', () => {
    const vehicle = {
      vehicleId: 'v1',
      registrationNumber: 'WB01ZZ0001',
      events: [{ startLat: 22, startLng: 88, maxSpeedKmh: 81 }, { startLat: null }],
    };
    const events = placedEvents({ vehicles: [vehicle] });
    expect(events).toHaveLength(1);
    expect(events[0].vehicle.registrationNumber).toBe('WB01ZZ0001');
    expect(placedEvents(null)).toEqual([]);
  });
});

describe('roadsLine', () => {
  it.each([
    [{ failed: true, total: 0, drawn: 0 }, /could not be loaded/],
    [{ failed: false, total: 0, drawn: 0 }, /No detected routes in the last 30 days/],
    [{ failed: false, total: 5, drawn: 0 }, /No road is known for these routes yet/],
    [{ failed: false, total: 78, drawn: 43 }, /43 of 78 are drawn/],
    [{ failed: false, total: 5, drawn: 5 }, /Every route is drawn/],
  ])('says what the map shows for %o', (counts, text) => {
    expect(roadsLine(counts)).toMatch(text);
  });
});

describe('drawNetwork', () => {
  let map;
  let group;
  beforeEach(() => {
    const el = document.createElement('div');
    map = L.map(el, { center: [22, 88], zoom: 5 });
    // Not on the map: jsdom has no canvas or SVG renderer to paint on.
    group = L.layerGroup();
    vi.spyOn(map, 'fitBounds').mockImplementation(() => map);
  });
  const draw = (extra) =>
    drawNetwork(group, map, {
      drawable: drawableRoutes([route()]),
      events: [],
      onPick: vi.fn(),
      onEvent: vi.fn(),
      ...extra,
    });
  const lines = () => group.getLayers().filter((layer) => layer instanceof L.Polyline);

  it('draws the road in the colour of its cost and opens the route on a click', () => {
    const onPick = vi.fn();
    draw({ onPick });
    const [, line] = lines();
    expect(line.options.color).toBe(COST_BANDS.LOW.color);
    line.fire('click');
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ routeId: 'r1' }));
    expect(map.fitBounds).toHaveBeenCalled();
  });

  it('shows the name and the cost on hover, as text and never as HTML', () => {
    draw({ drawable: drawableRoutes([route({ origin: '<img src=x>' })]) });
    const content = lines()[1].getTooltip().getContent();
    expect(content.textContent).toBe('<img src=x> → Site B · ₹35 per km');
    expect(content.querySelector('img')).toBeNull();
  });

  it('opens the audit of the truck behind an overspeed dot', () => {
    const onEvent = vi.fn();
    const vehicle = { vehicleId: 'v1', registrationNumber: 'WB01ZZ0001' };
    draw({
      drawable: [],
      events: [{ startLat: 22, startLng: 88, maxSpeedKmh: 81, vehicle }],
      onEvent,
    });
    group.getLayers()[0].fire('click');
    expect(onEvent).toHaveBeenCalledWith(vehicle);
  });

  it('stays over India when there is nothing to draw', () => {
    vi.spyOn(map, 'setView');
    draw({ drawable: [] });
    expect(map.setView).toHaveBeenCalledWith([22.5, 82], 5);
    expect(map.fitBounds).not.toHaveBeenCalled();
  });
});
