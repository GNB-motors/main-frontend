import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import TrackMapLayers from './TrackMapLayers';

const drawn = vi.hoisted(() => ({ lines: [], markers: [] }));
vi.mock('@react-google-maps/api', () => ({
  PolylineF: (props) => {
    drawn.lines.push(props);
    return null;
  },
  MarkerF: (props) => {
    drawn.markers.push(props);
    return null;
  },
}));

const track = {
  points: [
    { t: '2026-12-11T04:00:00Z', lat: 22.5, lng: 88.3 },
    { t: '2026-12-11T05:00:00Z', lat: 22.6, lng: 88.4 },
  ],
  segments: [],
  stops: [],
  events: [],
  landmarks: [],
};
const road = (kind) => ({
  mode: 'MATCHED',
  segments: [{ kind, t0: 1, t1: 2, points: track.points }],
});

beforeEach(() => {
  drawn.lines = [];
  drawn.markers = [];
  vi.stubGlobal('google', {
    maps: {
      SymbolPath: { CIRCLE: 0 },
      Point: class {},
      Size: class {},
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('the drive on the map', () => {
  it('marks where the period starts and ends', () => {
    render(<TrackMapLayers track={track} />);
    expect(drawn.markers.map((marker) => marker.position)).toEqual([
      { lat: 22.5, lng: 88.3 },
      { lat: 22.6, lng: 88.4 },
    ]);
    expect(drawn.markers.map((marker) => marker.title.slice(0, 5))).toEqual(['Start', 'End ·']);
  });

  it('has no pins without a drive', () => {
    render(<TrackMapLayers track={{ ...track, points: [] }} />);
    expect(drawn.markers).toEqual([]);
  });

  it('puts a white edge under the road, dashed where the road is a guess', () => {
    render(<TrackMapLayers track={track} roadTrail={road('MATCHED')} />);
    const [edge, line] = drawn.lines;
    expect(edge.options).toMatchObject({ strokeColor: '#ffffff' });
    expect(edge.options.strokeWeight).toBeGreaterThan(line.options.strokeWeight);
    expect(edge.options.zIndex).toBeLessThan(line.options.zIndex);

    drawn.lines = [];
    render(<TrackMapLayers track={track} roadTrail={road('INFERRED')} />);
    expect(drawn.lines[0].options.strokeOpacity).toBe(0);
    expect(drawn.lines[0].options.icons[0].icon.strokeColor).toBe('#ffffff');
  });
});
