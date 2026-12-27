import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import FillFilterMenu from './FillFilterMenu';

it('keeps the fuel filter behind one button', async () => {
  const onFuelChange = vi.fn();
  render(<FillFilterMenu fuelType={null} onFuelChange={onFuelChange} />);
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect(await screen.findByRole('radio', { name: 'All fuels' })).toBeChecked();
  fireEvent.click(screen.getByRole('radio', { name: 'Diesel' }));
  expect(onFuelChange).toHaveBeenCalledWith('DIESEL');
});

it('names the filter that is on without opening the menu', () => {
  render(<FillFilterMenu fuelType="DIESEL" onFuelChange={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Filters: Diesel' })).toBeInTheDocument();
});
