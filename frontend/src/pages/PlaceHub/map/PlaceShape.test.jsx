import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { CircleF, PolygonF } from '@react-google-maps/api';
import PlaceShape from './PlaceShape.jsx';
import { RISK_COLOR, styleOfType } from '../placeHubStyle.js';

vi.mock('@react-google-maps/api', () => ({
  PolygonF: vi.fn(() => null),
  CircleF: vi.fn(() => null),
}));

const ring = (lat, lng) => [
  { lat, lng },
  { lat, lng: lng + 0.1 },
  { lat: lat + 0.1, lng: lng + 0.1 },
];

const place = {
  id: 'site:1',
  type: 'SITE',
  lat: 22.5,
  lng: 88.3,
  radiusM: 300,
  polygon: ring(22.4, 88.2),
};

beforeEach(() => {
  PolygonF.mockClear();
  CircleF.mockClear();
});

describe('PlaceShape', () => {
  it('draws one polygon per part of a multi-part area and no circle', () => {
    render(
      <PlaceShape
        place={{ ...place, polygonParts: [[ring(22.4, 88.2)], [ring(23.4, 89.2)]] }}
        selected={false}
        showCircle
        interactive
        onSelect={() => {}}
      />,
    );
    expect(PolygonF).toHaveBeenCalledTimes(2);
    expect(CircleF).not.toHaveBeenCalled();
    expect(PolygonF.mock.calls[0][0].paths).toEqual([ring(22.4, 88.2)]);
    expect(PolygonF.mock.calls[1][0].paths).toEqual([ring(23.4, 89.2)]);
  });

  it('falls back to the single polygon when there are no parts', () => {
    render(
      <PlaceShape place={place} selected={false} showCircle interactive onSelect={() => {}} />,
    );
    expect(PolygonF).toHaveBeenCalledTimes(1);
    expect(CircleF).not.toHaveBeenCalled();
  });

  it('draws a circle only when there is no area at all', () => {
    render(
      <PlaceShape
        place={{ ...place, polygon: null }}
        selected={false}
        showCircle
        interactive
        onSelect={() => {}}
      />,
    );
    expect(PolygonF).not.toHaveBeenCalled();
    expect(CircleF).toHaveBeenCalledTimes(1);
  });

  it('draws the area in the colour of the pin, whatever the type', () => {
    render(
      <PlaceShape
        place={{ ...place, type: 'LOADING', polygonParts: [[ring(22.4, 88.2)]] }}
        selected={false}
        showCircle
        interactive
        onSelect={() => {}}
      />,
    );
    expect(PolygonF).toHaveBeenCalledTimes(1);
    const options = PolygonF.mock.calls[0][0].options;
    expect(options.fillColor).toBe(styleOfType('LOADING').color);
    expect(options.strokeColor).toBe(styleOfType('LOADING').color);
    expect(options.fillOpacity).toBe(0.18);
    expect(options.strokeWeight).toBe(2);
  });

  it('draws the busiest part on top when the place has one', () => {
    render(
      <PlaceShape
        place={{
          ...place,
          polygonParts: [[ring(22.4, 88.2)]],
          coreParts: [[ring(22.45, 88.25)]],
          type: 'FUEL_PUMP',
        }}
        selected={false}
        showCircle
        interactive
        onSelect={() => {}}
      />,
    );
    expect(PolygonF).toHaveBeenCalledTimes(2);
    const core = PolygonF.mock.calls[1][0];
    expect(core.options.fillOpacity).toBe(0.45);
    expect(core.options.strokeOpacity).toBe(0);
    expect(core.options.fillColor).toBe(styleOfType('FUEL_PUMP').color);
  });

  it('draws no busiest part when the place has none', () => {
    render(
      <PlaceShape
        place={{ ...place, polygonParts: [[ring(22.4, 88.2)]] }}
        selected={false}
        showCircle
        interactive
        onSelect={() => {}}
      />,
    );
    expect(PolygonF).toHaveBeenCalledTimes(1);
    expect(PolygonF.mock.calls[0][0].options.fillOpacity).toBe(0.18);
  });
});

it.each([
  [false, 2.5],
  [true, 3.5],
])(
  'shows a fuel risk as a red edge and keeps the colour of the type (selected: %s)',
  (selected, weight) => {
    render(
      <PlaceShape
        place={{
          ...place,
          type: 'UNLOADING',
          status: 'PROPOSED',
          risk: true,
          polygonParts: [[ring(22.4, 88.2)]],
          coreParts: [[ring(22.45, 88.25)]],
        }}
        selected={selected}
        interactive
        onSelect={() => {}}
      />,
    );
    const area = PolygonF.mock.calls[0][0].options;
    const core = PolygonF.mock.calls[1][0].options;
    expect(area).toMatchObject({
      strokeColor: RISK_COLOR,
      strokeOpacity: 0.9,
      strokeWeight: weight,
      fillColor: styleOfType('UNLOADING').color,
    });
    expect(core.fillColor).toBe(styleOfType('UNLOADING').color);
  },
);

it('gives the circle of a risky place the same red edge', () => {
  render(
    <PlaceShape
      place={{ ...place, type: 'PARKING', polygon: null, risk: true }}
      showCircle
      onSelect={() => {}}
    />,
  );
  expect(CircleF.mock.calls[0][0].options).toMatchObject({
    fillColor: styleOfType('PARKING').color,
    strokeColor: RISK_COLOR,
  });
});
