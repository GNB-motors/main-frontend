import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import trackFixture from '../../test/fixtures/redesign/track.json';
import TrackTimeline from './TrackTimeline';

function renderTimeline(overrides = {}) {
  const props = {
    track: trackFixture,
    points: trackFixture.points,
    playheadIndex: 0,
    isPlaying: false,
    speed: 1,
    onTogglePlay: vi.fn(),
    onSpeedChange: vi.fn(),
    onSeekToTime: vi.fn(),
    onApplyRange: vi.fn(),
    onExit: vi.fn(),
    from: new Date('2026-11-01T13:00:00Z'),
    to: new Date('2026-11-01T19:30:00Z'),
    ...overrides,
  };
  render(<TrackTimeline {...props} />);
  return props;
}

describe('TrackTimeline', () => {
  it('keeps a boundary stop inside the recorded timeline when the chosen range is wider', () => {
    renderTimeline({
      track: {
        ...trackFixture,
        stops: [
          {
            startAt: '2026-11-01T12:00:00Z',
            endAt: '2026-11-01T20:00:00Z',
            durationMin: 480,
            place: { name: 'Boundary stop' },
          },
        ],
      },
      from: new Date('2026-11-01T12:00:00Z'),
      to: new Date('2026-11-01T20:00:00Z'),
    });
    expect(screen.getByRole('button', { name: /^Boundary stop · 8 h/ })).toHaveStyle({
      left: '0%',
      width: '100%',
    });
  });

  it('omits stop markers when the stop does not overlap the recorded drive', () => {
    renderTimeline({
      track: {
        ...trackFixture,
        stops: [
          {
            startAt: '2026-11-01T11:00:00Z',
            endAt: '2026-11-01T12:00:00Z',
            durationMin: 60,
            place: { name: 'Earlier stop' },
          },
        ],
      },
    });
    expect(screen.queryByRole('button', { name: /Earlier stop/ })).not.toBeInTheDocument();
  });

  it('offers play and pause', () => {
    const props = renderTimeline();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(props.onTogglePlay).toHaveBeenCalled();
  });

  it('offers the four speeds and says which one is on', () => {
    const props = renderTimeline({ speed: 10 });
    fireEvent.click(screen.getByRole('button', { name: '40×' }));
    expect(props.onSpeedChange).toHaveBeenCalledWith(40);
    expect(screen.getByRole('button', { name: '10×' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows the summary of the drive', () => {
    renderTimeline();
    expect(screen.getByText('360.8 km')).toBeInTheDocument();
    expect(screen.getByText(/5 h 12 min driving/)).toBeInTheDocument();
  });

  it('offers a way out of Track mode', () => {
    const props = renderTimeline();
    fireEvent.click(screen.getByRole('button', { name: 'Leave Track mode' }));
    expect(props.onExit).toHaveBeenCalled();
  });

  it('says when the path is thinned out, whatever the length of the range', () => {
    renderTimeline({ track: { ...trackFixture, downsampled: true, rawCount: 8795 } });
    expect(screen.getByText(/The path is simplified: 9 of 8,795 fixes/)).toBeInTheDocument();
  });

  it('does not say so when every fix is drawn', () => {
    renderTimeline({ from: new Date('2026-01-01T00:00:00Z') });
    expect(screen.queryByText(/simplified/)).not.toBeInTheDocument();
  });

  it('goes to the exact moment of an event when its marker is clicked', () => {
    const props = renderTimeline();
    fireEvent.click(screen.getByRole('button', { name: /Over 60 km\/h/ }));
    // The fixture has nine fixes at uneven times; the event sits between two.
    expect(props.onSeekToTime).toHaveBeenCalledWith(new Date('2026-11-01T14:02:00Z'));
  });

  it('puts the playhead and the covered distance at the time, not at the fix number', () => {
    // 3 h 15 min into a 6 h 30 min drive: half the time, but the 6th of 9 fixes.
    renderTimeline({ playheadIndex: 5, playheadTime: new Date('2026-11-01T16:15:00Z') });
    expect(screen.getByTestId('track-playhead')).toHaveStyle({ left: '50%' });
    const slider = screen.getByRole('slider', { name: 'Position in the drive' });
    expect(slider).toHaveAttribute('aria-valuenow', '195');
    expect(slider).toHaveAttribute('aria-valuemax', '390');
  });

  it('reads the whole distance of the summary at the end of the bar', () => {
    renderTimeline({ playheadIndex: 8, playheadTime: new Date('2026-11-01T19:30:00Z') });
    expect(screen.getByText('360.8 of 360.8 km')).toBeInTheDocument();
  });

  it('steps from fix to fix with the arrow keys, by time', () => {
    const props = renderTimeline({
      playheadIndex: 3,
      playheadTime: new Date('2026-11-01T15:20:00Z'),
    });
    const slider = screen.getByRole('slider', { name: 'Position in the drive' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(props.onSeekToTime).toHaveBeenLastCalledWith(new Date('2026-11-01T15:45:00Z'));
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(props.onSeekToTime).toHaveBeenLastCalledWith(new Date('2026-11-01T15:05:00Z'));
  });

  it('draws a stop as wide as it lasted', () => {
    // 30 min of 390 min.
    renderTimeline();
    const stop = screen.getByRole('button', { name: /^JK BUXAR · 30 min/ });
    expect(parseFloat(stop.style.width)).toBeCloseTo((30 / 390) * 100, 5);
  });

  it('groups events that would overlap into one marker with a count', () => {
    const at = (min) => new Date(Date.parse('2026-11-01T14:00:00Z') + min * 60000).toISOString();
    const props = renderTimeline({
      track: {
        ...trackFixture,
        events: [0, 1, 2].map((min) => ({
          kind: 'OVERSPEED',
          at: at(min),
          endAt: at(min + 1),
          text: 'Over 60 km/h',
        })),
      },
    });
    const marker = screen.getByRole('button', { name: /^3 events/ });
    expect(marker).toHaveTextContent('3');
    fireEvent.click(marker);
    expect(props.onSeekToTime).toHaveBeenCalledWith(new Date(at(0)));
  });

  it('names what each colour on the bar means, once', () => {
    renderTimeline();
    const key = screen.getByRole('list', { name: 'What the bar shows' });
    ['Loaded', 'Empty', 'No trip', 'Stop', 'Overspeed', 'No GPS'].forEach((name) =>
      expect(within(key).getByText(name)).toBeInTheDocument(),
    );
    // This drive has no run to the next pickup, so the key does not explain one.
    expect(within(key).queryByText('To next pickup')).not.toBeInTheDocument();
  });

  it('says when the truck stopped reporting before the range ended', () => {
    renderTimeline({ to: new Date('2026-11-01T21:11:00Z') });
    expect(screen.getByText(/No fix after 2 Nov, 1:00 am/)).toBeInTheDocument();
  });

  it('does not call a truck stopped when there is no fix to say so', () => {
    renderTimeline({ track: null, points: [] });
    expect(screen.queryByText(/Stopped/)).not.toBeInTheDocument();
  });
});

it('says there is nothing to play, and still lets the owner pick another range', () => {
  const props = renderTimeline({
    points: [],
    track: {
      points: [],
      stops: [],
      events: [],
      segments: [],
      summary: { km: null, driveMin: null, stopMin: null, maxKmh: null },
    },
  });
  expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Rewind to start' })).toBeDisabled();
  expect(screen.getByText(/^No GPS points for this period/)).toBeVisible();
  expect(screen.getByText('Distance not known').parentElement).toHaveTextContent(
    /^Distance not known$/,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Change journey date range' }));
  fireEvent.click(screen.getByRole('button', { name: 'Yesterday' }));
  expect(props.onApplyRange).toHaveBeenCalled();
});

it('says nothing about missing points while the drive is loading', () => {
  renderTimeline({ track: null, points: [] });
  expect(screen.queryByText(/No GPS points/)).toBeNull();
});

it('changes the date range from inside the replay console', () => {
  const props = renderTimeline();
  const range = screen.getByRole('button', { name: 'Change journey date range' });
  expect(range.closest('.track-replay-console')).not.toBeNull();
  fireEvent.click(range);
  fireEvent.click(screen.getByRole('button', { name: 'Yesterday' }));
  expect(props.onApplyRange).toHaveBeenCalledWith({ from: expect.any(Date), to: expect.any(Date) });
});

it('shows the selected replay window in IST and updates when the loaded range changes', () => {
  const onApplyRange = vi.fn();
  const { rerender } = render(
    <TrackTimeline
      from={new Date('2026-11-17T16:54:00Z')}
      to={new Date('2026-11-18T16:47:00Z')}
      onApplyRange={onApplyRange}
    />,
  );
  const range = screen.getByRole('button', { name: 'Change journey date range' });
  expect(range).toHaveTextContent('From');
  expect(range).toHaveTextContent('To');
  expect(range).toHaveTextContent('IST');
  expect(range).toHaveTextContent('17 Nov, 10:24 pm');
  expect(range).toHaveTextContent('18 Nov, 10:17 pm');
  rerender(
    <TrackTimeline
      from={new Date('2026-11-18T00:00:00Z')}
      to={new Date('2026-11-18T02:00:00Z')}
      onApplyRange={onApplyRange}
    />,
  );
  const updatedRange = screen.getByRole('button', { name: 'Change journey date range' });
  expect(updatedRange).toHaveTextContent('18 Nov, 5:30 am');
  expect(updatedRange).toHaveTextContent('18 Nov, 7:30 am');
  expect(updatedRange).not.toHaveTextContent('17 Nov');
});
