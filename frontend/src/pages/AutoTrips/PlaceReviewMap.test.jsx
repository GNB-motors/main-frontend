import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import VectorGoogleMap from '../LiveTracking/VectorGoogleMap.jsx';
import { CircleF, MarkerF } from '@react-google-maps/api';
import PlaceReviewMap from './PlaceReviewMap';

const { loader, map, disconnect } = vi.hoisted(() => ({
  loader: { isLoaded: true, loadError: null },
  map: { setCenter: vi.fn(), setZoom: vi.fn(), fitBounds: vi.fn() },
  disconnect: vi.fn(),
}));
vi.mock('@react-google-maps/api', () => ({
  useLoadScript: () => loader,
  CircleF: vi.fn(() => null),
  MarkerF: vi.fn(() => null),
}));
vi.mock('../LiveTracking/VectorGoogleMap.jsx', async () => {
  const { useEffect } = await import('react');
  return {
    default: vi.fn(function TestMap({ children, onLoad }) {
      useEffect(() => {
        onLoad(map);
      }, [onLoad]);
      return <div>{children}</div>;
    }),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  loader.isLoaded = true;
  loader.loadError = null;
  vi.stubGlobal('google', {
    maps: {
      SymbolPath: { CIRCLE: 0 },
      Point: class {
        constructor(x, y) {
          this.x = x;
          this.y = y;
        }
      },
      event: { trigger: vi.fn() },
    },
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {
        disconnect();
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it('uses the same Google renderer as Track and switches road/satellite without moving the stop', () => {
  render(<PlaceReviewMap point={{ lat: 22.5, lng: 88.2, radiusM: 120 }} />);
  expect(VectorGoogleMap.mock.lastCall[0]).toMatchObject({ options: { mapTypeId: 'roadmap' } });
  expect(VectorGoogleMap.mock.lastCall[0].osmBasemap).toBeFalsy();
  expect(MarkerF.mock.lastCall[0].position).toEqual({ lat: 22.5, lng: 88.2 });
  expect(CircleF.mock.lastCall[0]).toMatchObject({ center: { lat: 22.5, lng: 88.2 }, radius: 120 });
  const fits = map.setCenter.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Satellite' }));
  expect(VectorGoogleMap.mock.lastCall[0].options.mapTypeId).toBe('hybrid');
  expect(map.setCenter).toHaveBeenCalledTimes(fits);
  fireEvent.click(screen.getByRole('button', { name: 'Map', exact: true }));
  expect(VectorGoogleMap.mock.lastCall[0].options.mapTypeId).toBe('roadmap');
});

it('keeps a location link available while loading and after a map error', () => {
  loader.isLoaded = false;
  const { rerender } = render(<PlaceReviewMap point={{ lat: 22.5, lng: 88.2 }} />);
  expect(screen.getByText('Loading map…')).toBeInTheDocument();
  loader.loadError = new Error('Network unavailable');
  rerender(<PlaceReviewMap point={{ lat: 22.5, lng: 88.2 }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('The map could not load.');
  expect(screen.getByRole('link', { name: 'Open location in Google Maps' })).toHaveAttribute(
    'href',
    'https://www.google.com/maps?q=22.5,88.2',
  );
  expect(VectorGoogleMap).not.toHaveBeenCalled();
});

it('follows the newly selected stop and disconnects its resize observer on leaving', () => {
  const { rerender, unmount } = render(<PlaceReviewMap point={{ lat: 22.5, lng: 88.2 }} />);
  rerender(<PlaceReviewMap point={{ lat: 23.2, lng: 87.4 }} />);
  expect(map.setCenter).toHaveBeenLastCalledWith({ lat: 23.2, lng: 87.4 });
  expect(screen.getByRole('link', { name: 'Open location in Google Maps' })).toHaveAttribute(
    'href',
    'https://www.google.com/maps?q=23.2,87.4',
  );
  unmount();
  expect(disconnect).toHaveBeenCalled();
});

it.each([null, { lat: 91, lng: 88 }, { lat: 22, lng: 181 }])(
  'does not create a map for an absent or invalid point: %j',
  (point) => {
    render(<PlaceReviewMap point={point} />);
    expect(screen.getByText(/No location recorded/)).toBeInTheDocument();
    expect(VectorGoogleMap).not.toHaveBeenCalled();
  },
);
