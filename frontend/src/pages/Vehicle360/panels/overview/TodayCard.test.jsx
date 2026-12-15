import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import TodayCard from './TodayCard';

describe("today's shift with nothing measured", () => {
  it('shows "—" for every missing figure and never a 0', () => {
    render(<TodayCard health={{ today: {} }} livePosition={null} />);
    expect(screen.queryByText('0 L')).toBeNull();
    expect(screen.queryByText('0.0 h')).toBeNull();
    expect(screen.queryByText('0 min')).toBeNull();
    expect(screen.queryByText('Connected (Cell Tower / 4G)')).toBeNull();
    expect(screen.queryByText('Standby')).toBeNull();
    expect(screen.queryByText('parked at depot')).toBeNull();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('reads the GPS fix only from the live position', () => {
    render(<TodayCard health={{ today: {} }} livePosition={{ view: { hasGpsFix: true } }} />);
    expect(screen.getByText('Yes')).not.toBeNull();
    expect(screen.queryByText('Connected (Cell Tower / 4G)')).toBeNull();
  });

  it('keeps the readings the backend did send', () => {
    render(
      <TodayCard
        health={{
          today: { distanceKm: 120, fuelBurnedL: 10, engineHours: 3, idlingDurationMin: 4 },
        }}
        livePosition={{ view: { hasGpsFix: true, status: 'stopped' } }}
      />,
    );
    expect(screen.getByText('120 km')).not.toBeNull();
    expect(screen.getByText('10 L')).not.toBeNull();
    expect(screen.getByText('3 h')).not.toBeNull();
    expect(screen.getByText('4 min')).not.toBeNull();
  });

  it('says "stopped" only when the live status says so', () => {
    render(
      <TodayCard
        health={{ today: { distanceKm: 120 } }}
        livePosition={{ view: { status: 'stopped' } }}
      />,
    );
    expect(screen.getByText('stopped')).not.toBeNull();
  });
});
