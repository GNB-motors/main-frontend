import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import VehicleMiniMap from './VehicleMiniMap';

vi.mock('../../utils/googleMapsLoader.js', () => ({
  googleMapsLoaderOptions: { googleMapsApiKey: 'test' },
}));
vi.mock('@react-google-maps/api', () => ({
  useLoadScript: () => ({ isLoaded: true }),
  GoogleMap: ({ children }) => <div>{children}</div>,
  MarkerF: ({ icon }) => <span data-testid="marker">{decodeURIComponent(icon.url)}</span>,
}));

const BEAM = 'Forward Flashlight Beam';
const position = {
  latitude: 23.5,
  longitude: 87.3,
  view: { status: 'moving', lastFixAt: new Date().toISOString() },
};

describe('the truck on the map of the Vehicle details page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('points the way the truck drives, in its status colour', () => {
    render(<VehicleMiniMap livePosition={{ ...position, courseDegrees: 135 }} />);
    const marker = screen.getByTestId('marker').textContent;
    expect(marker).toContain('rotate(135, 48, 48)');
    expect(marker).toContain('#0C9F41');
    expect(marker).toContain(BEAM);
  });

  it('shows no direction when the box sent none', () => {
    render(<VehicleMiniMap livePosition={{ ...position, courseDegrees: null }} />);
    expect(screen.getByTestId('marker').textContent).not.toContain(BEAM);
  });
});
