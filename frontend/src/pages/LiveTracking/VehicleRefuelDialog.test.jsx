import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import VehicleRefuelDialog from './VehicleRefuelDialog';

it('keeps missing advice separate from fabricated zero readings', () => {
  render(<VehicleRefuelDialog plate="WB11F8162" onClose={vi.fn()} />);
  expect(screen.getByRole('heading', { name: 'Refuel status' })).toBeInTheDocument();
  expect(screen.getByText('WB11F8162')).toBeInTheDocument();
  expect(screen.getByText(/No refuel advice yet/)).toBeInTheDocument();
  expect(screen.queryByText('0 L')).not.toBeInTheDocument();
});

it('shows unavailable readings as unknown and does not label an unknown status Normal', () => {
  render(
    <VehicleRefuelDialog plate="WB11F8162" advisory={{ currentFuelL: 0 }} onClose={vi.fn()} />,
  );
  expect(screen.getByText('No data')).toBeInTheDocument();
  expect(screen.getByText('0 L')).toBeInTheDocument();
  expect(screen.getAllByText('—')).toHaveLength(4);
});

it('offers retry for failed advice and refresh for the current readings', () => {
  const onRetry = vi.fn();
  render(
    <VehicleRefuelDialog
      plate="WB11F8162"
      error={new Error('network down')}
      onRetry={onRetry}
      onClose={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(onRetry).toHaveBeenCalledTimes(2);
});

it('shows status and readings while new data refreshes, and disables repeat refresh', () => {
  render(
    <VehicleRefuelDialog
      plate="WB11F8162"
      advisory={{ status: 'CRITICAL', estimatedRangeKm: 70 }}
      loading
      onRetry={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  expect(screen.getByText('Refuel now').closest('[data-refuel-state]')).toHaveAttribute(
    'data-refuel-state',
    'needed',
  );
  expect(screen.getByText('70 km')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
});
