import { describe, expect, it } from 'vitest';
import { overviewRoute } from './overviewRouteModel';

const point = (hour, lat, lng) => ({ t: `2026-12-20T${hour}:00:00+05:30`, lat, lng });

describe('what the overview map of a truck draws', () => {
  it('draws a truck anywhere, also far from the east', () => {
    const { position, fit } = overviewRoute(null, { latitude: 23.02, longitude: 72.57 });
    expect(position).toEqual({ lat: 23.02, lng: 72.57 });
    expect(fit).toEqual([position]);
  });

  it('breaks the line where the box was silent', () => {
    const track = {
      points: [
        point('06', 23, 87),
        point('07', 23.1, 87.1),
        point('10', 23.6, 87.6),
        point('11', 23.7, 87.7),
      ],
      segments: [
        { kind: 'GAP', fromT: '2026-12-20T07:00:00+05:30', toT: '2026-12-20T10:00:00+05:30' },
      ],
    };
    expect(overviewRoute(track, null).routes.map(({ path }) => path.length)).toEqual([2, 2]);
    expect(overviewRoute({ points: track.points }, null).routes).toHaveLength(1);
  });

  it('counts stops at one place together and needs no recorded road for them', () => {
    const track = {
      points: [],
      stops: [
        { place: { lat: 25.0, lng: 83.0, name: null } },
        { place: { lat: 25.005, lng: 83.005, name: 'Test Yard' } },
        { place: { lat: 25.5, lng: 83.5, name: 'Test Plant' } },
        { place: null },
      ],
    };
    const { stops, routes } = overviewRoute(track, null);
    expect(routes).toEqual([]);
    expect(stops.map(({ count, name }) => [count, name])).toEqual([
      [2, 'Test Yard'],
      [1, 'Test Plant'],
    ]);
  });

  it('does not zoom out for one stray fix', () => {
    const track = { points: [point('06', 23, 87), point('07', 0, 0), point('08', 23.1, 87.1)] };
    expect(overviewRoute(track, null).fit).toEqual([
      { lat: 23, lng: 87 },
      { lat: 23.1, lng: 87.1 },
    ]);
  });
});
