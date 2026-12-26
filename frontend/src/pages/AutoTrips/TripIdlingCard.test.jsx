import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TripIdlingCard from './TripIdlingCard';

describe('TripIdlingCard', () => {
  it('shows total, excess and the priced ₹', () => {
    render(
      <TripIdlingCard
        data={{ stops: 3, excessStops: 2, totalMin: 95, excessMin: 70, excessRupees: 120 }}
      />,
    );
    expect(screen.getByText('1h 35m')).toBeInTheDocument(); // total
    expect(screen.getByText('1h 10m')).toBeInTheDocument(); // excess
    expect(screen.getByText('₹120')).toBeInTheDocument();
    expect(screen.getByText(/3 stops/)).toBeInTheDocument();
  });

  it('shows the short stops apart from the excess, with the limit in words', () => {
    render(
      <TripIdlingCard
        data={{
          stops: 5,
          excessStops: 1,
          totalMin: 70,
          excessMin: 40,
          excessRupees: 120,
          shortStops: 4,
          shortMin: 30,
          shortRupees: 60,
          idleThresholdMin: 20,
        }}
      />,
    );
    expect(screen.getByText('1 stop of 20 min or more')).toBeInTheDocument();
    expect(screen.getByText('Short stops')).toBeInTheDocument();
    expect(screen.getByText('4 stops under 20 min · ₹60')).toBeInTheDocument();
  });

  it('shows a dash, not a zero, when the excess was not priced', () => {
    render(
      <TripIdlingCard
        data={{ stops: 1, excessStops: 1, totalMin: 30, excessMin: 30, excessRupees: null }}
      />,
    );
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.getByText('Not priced for this trip')).toBeInTheDocument();
  });

  it('says so when the trip had no idling', () => {
    render(<TripIdlingCard data={{ stops: 0, totalMin: 0, excessMin: 0, excessRupees: null }} />);
    expect(screen.getByText(/No engine-on idling recorded/)).toBeInTheDocument();
  });

  it('falls back gracefully when the endpoint has no data', () => {
    render(<TripIdlingCard data={null} error={new Error('404')} />);
    expect(screen.getByText(/isn’t available yet/)).toBeInTheDocument();
  });
});
