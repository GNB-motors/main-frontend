import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import HubPeriodPicker from './HubPeriodPicker';

const setup = (props = {}) => {
  const onPreset = vi.fn();
  const onRange = vi.fn();
  render(
    <HubPeriodPicker
      preset={null}
      range={{ from: '2026-08-03', to: '2026-08-05' }}
      onPreset={onPreset}
      onRange={onRange}
      {...props}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /^Period:/ }));
  return { onPreset, onRange };
};

it('offers the quick periods and picks one with a single click', async () => {
  const { onPreset } = setup({ preset: '7DAYS' });
  const options = await screen.findAllByRole('option');
  expect(options.map((option) => option.textContent)).toEqual([
    'Today',
    'Yesterday',
    '7 days',
    '30 days',
    'This month',
    '90 days',
    'Pick dates…',
  ]);
  expect(screen.getByRole('option', { name: '7 days' })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('option', { name: 'Yesterday' }));
  expect(onPreset).toHaveBeenCalledWith('YESTERDAY');
});

it('picks whole days on the calendar, with no hours to choose', async () => {
  const { onRange } = setup();
  expect(screen.getByText('3 Aug – 5 Aug 2026')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('option', { name: 'Pick dates…' }));
  fireEvent.click(await screen.findByRole('button', { name: /August 7th, 2026/ }));
  expect(screen.queryByLabelText('From time')).not.toBeInTheDocument();
  expect(onRange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
  expect(onRange).toHaveBeenCalledWith({ from: '2026-08-03', to: '2026-08-07' });
});

it('refuses a period longer than the open view can read', async () => {
  setup({ range: { from: '2026-01-01', to: '2026-06-30' }, maxDays: 92 });
  fireEvent.click(await screen.findByRole('option', { name: 'Pick dates…' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Choose up to 92 days');
  expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
});
