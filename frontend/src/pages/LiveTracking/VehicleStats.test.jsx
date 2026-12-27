import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import VehicleStats from './VehicleStats';
import VehicleReadingTiles from './VehicleReadingTiles';

/** A box that sends its place, the speed and the key, and nothing else. */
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
const truck = {
  signals: GPS_ONLY,
  live: true,
  status: 'idling',
  speed: 0,
  cardActivity: {
    today: {
      dayStart: new Date().toISOString(),
      distanceKm: 48,
      idlingMin: 90,
      stoppedMin: 600,
      engineOnMin: 305,
    },
  },
};

describe('the panel of a truck whose box sends no engine data', () => {
  it('leaves out what the box never sends and shows the day', () => {
    render(<VehicleStats vehicle={truck} now={{ readings: {} }} />);
    for (const label of ['Battery voltage', 'Total engine hours', 'Fuel economy']) {
      expect(screen.queryByText(label)).toBeNull();
    }
    expect(screen.queryByText('Service details')).toBeNull();
    expect(screen.getByText('≈ 48 km')).toBeVisible();
    expect(screen.getByText('≈ 5 h 5 min')).toBeVisible();
    expect(screen.queryByText('—')).toBeNull();
  });

  it('says in one line what the box sends', () => {
    render(<VehicleReadingTiles vehicle={truck} now={{ readings: {} }} />);
    expect(screen.queryByText('Fuel level')).toBeNull();
    expect(screen.queryByText('Odometer')).toBeNull();
    expect(screen.getByText('This GPS box sends location, speed and key only')).toBeVisible();
  });

  it('keeps every row while it is not known what the box sends', () => {
    render(<VehicleStats vehicle={{ ...truck, signals: null }} now={{ readings: {} }} />);
    expect(screen.getByText('Battery voltage').parentElement).toHaveTextContent('No data');
    expect(screen.getByText('Service details')).toBeInTheDocument();
  });

  it('shows a value although the box was not known to send it', () => {
    const readings = { batteryVoltage: { value: 24.4, freshness: 'live' } };
    render(<VehicleStats vehicle={truck} now={{ readings }} />);
    expect(screen.getByText('24.4 V')).toBeVisible();
  });
});

it('calls an odometer that stands still while the truck drives not working', () => {
  const vehicle = { ...truck, signals: { ...GPS_ONLY, odometer: 'NOT_BELIEVED' } };
  const readings = { odometerKm: { value: 43478, at: '2026-12-02T06:00:00Z', freshness: 'live' } };
  render(<VehicleReadingTiles vehicle={vehicle} now={{ readings }} />);
  expect(screen.getByText('Not working')).toBeVisible();
  expect(screen.getByText('Stands at 43,478 km')).toBeVisible();
});
