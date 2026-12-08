import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripStatus from './TripStatus';

const renderStatus = (props) =>
  render(
    <MemoryRouter>
      <TripStatus {...props} />
    </MemoryRouter>,
  );

describe('TripStatus', () => {
  it('links a truck on the road to itself on Live Tracking', () => {
    renderStatus({ status: 'OPEN', registrationNumber: 'WB11F2862' });
    expect(screen.getByRole('link', { name: 'On the road' })).toHaveAttribute(
      'href',
      '/live-tracking?vehicle=WB11F2862',
    );
  });

  it('keeps a finished trip as a plain pill', () => {
    renderStatus({ status: 'COMPLETE', registrationNumber: 'WB11F2862' });
    expect(screen.queryByRole('link')).toBeNull();
  });
});
