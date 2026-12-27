import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import GpsBoxNote from './GpsBoxNote';

describe('a truck with two GPS boxes', () => {
  it('names the box that does not move and the one it shows', () => {
    render(<GpsBoxNote gpsBox={{ used: 'FLEETEDGE', notUsed: ['WHEELSEYE'] }} />);
    expect(
      screen.getByText('The WheelsEye box of this truck does not move; showing the FleetEdge box'),
    ).toBeVisible();
  });

  it('says nothing when there is nothing to check', () => {
    const { container } = render(<GpsBoxNote gpsBox={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
