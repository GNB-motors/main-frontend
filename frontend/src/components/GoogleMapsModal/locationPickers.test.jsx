import { expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { GoogleMap } from '@react-google-maps/api';
import GoogleMapsModal from './GoogleMapsModal.jsx';
import { AddLocationMap } from '../../pages/Locations/AddLocationMap.jsx';

vi.mock('@react-google-maps/api', () => ({
  GoogleMap: vi.fn(() => null),
  LoadScript: () => null,
  Marker: () => null,
  useLoadScript: () => ({ isLoaded: true, loadError: null }),
}));
vi.mock('./GoogleMapsSearch', () => ({ default: () => null }));

it.each([
  ['location dialog', <GoogleMapsModal isOpen onClose={() => {}} onApply={() => {}} />],
  ['new location page', <AddLocationMap isLoaded mapRef={{ current: null }} formData={{}} />],
])('the %s has one set of zoom buttons', (_, picker) => {
  GoogleMap.mockClear();
  render(picker);
  const { options } = GoogleMap.mock.lastCall[0];
  // Every control Google adds by itself is off, also one we do not know yet.
  expect(options).toMatchObject({ disableDefaultUI: true, zoomControl: true });
  expect(options.cameraControl).toBeUndefined();
});
