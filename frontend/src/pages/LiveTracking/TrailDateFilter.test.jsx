import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TrailDateFilter from './TrailDateFilter.jsx';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-02T08:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('map trail date filter', () => {
  it('loads Yesterday directly from the map', () => {
    const onSelect = vi.fn();
    render(<TrailDateFilter selection={{ period: 'today' }} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Yesterday' }));
    expect(onSelect).toHaveBeenCalledWith({ period: 'yesterday' });
  });
  it('shows the trail of the chosen hours only after Apply', async () => {
    const onSelect = vi.fn();
    render(
      <TrailDateFilter
        selection={{ period: 'custom', startDate: '2026-10-20', endDate: '2026-10-22' }}
        onSelect={onSelect}
      />,
    );
    const custom = screen.getByRole('button', { name: 'Custom date' });
    expect(custom).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(custom);
    fireEvent.change(await screen.findByLabelText('From time'), { target: { value: '06:00' } });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(onSelect).toHaveBeenCalledWith({
      period: 'custom',
      startDate: '2026-10-20T06:00',
      endDate: '2026-10-22',
    });
  });
  it('does not offer more days than a road trail can hold', async () => {
    render(
      <TrailDateFilter
        selection={{ period: 'custom', startDate: '2026-10-13', endDate: '2026-10-20' }}
        onSelect={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Custom date' }));
    fireEvent.click(await screen.findByRole('button', { name: /October 10th, 2026/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose up to 8 days');
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
  });
  it('keeps date choices available after an empty result', () => {
    render(
      <TrailDateFilter
        selection={{ period: 'yesterday' }}
        notice="No recorded trail for this day."
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('No recorded trail');
    expect(screen.getByRole('button', { name: 'Today' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Custom date' })).toBeEnabled();
  });
});
