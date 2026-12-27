import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TripReturnButton from './TripReturnButton';

const open = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <TripReturnButton />
    </MemoryRouter>,
  );

it('goes back to the trips list with its filters', () => {
  const list = '/auto-trips?range=7d&status=OPEN';
  open(`/approvals?type=trips&returnTo=${encodeURIComponent(list)}`);
  expect(screen.getByRole('link', { name: 'Back to trips' })).toHaveAttribute('href', list);
});

it.each([
  '/approvals?type=trips',
  '/approvals?returnTo=/digest',
  '/approvals?returnTo=https://example.com/auto-trips',
  '/approvals?returnTo=//example.com/auto-trips',
])('shows nothing when the trips list did not open the page: %s', (url) => {
  open(url);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
