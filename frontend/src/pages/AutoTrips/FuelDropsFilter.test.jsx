import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import FuelDropsFilter from './FuelDropsFilter';

describe('FuelDropsFilter', () => {
  it('turns the URL filter on and back to page one', () => {
    const set = vi.fn();
    render(
      <FuelDropsFilter
        searchParams={new URLSearchParams('page=3&status=OPEN')}
        setSearchParams={set}
      />,
    );
    const button = screen.getByRole('button', { name: 'Only trips with fuel drops' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    expect(set.mock.calls[0][0].toString()).toBe('status=OPEN&fuelDrops=1');
  });

  it('turns it off', () => {
    const set = vi.fn();
    render(
      <FuelDropsFilter searchParams={new URLSearchParams('fuelDrops=1')} setSearchParams={set} />,
    );
    const button = screen.getByRole('button', { name: 'Only trips with fuel drops' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(set.mock.calls[0][0].toString()).toBe('');
  });
});
