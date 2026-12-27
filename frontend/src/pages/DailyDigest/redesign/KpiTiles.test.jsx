import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import KpiTiles from './KpiTiles';

const show = (isToday) =>
  render(
    <MemoryRouter>
      <KpiTiles
        values={{ trips: 62, km: 677, kmPartial: true }}
        isToday={isToday}
        day="2026-12-23"
      />
    </MemoryRouter>,
  );

it('is still counting only while the day runs', () => {
  show(true);
  expect(screen.getByText(/still counting/)).toBeInTheDocument();
});

it('says that km are missing once the day is over', () => {
  show(false);
  expect(screen.getByText(/km missing for some trips/)).toBeInTheDocument();
  expect(screen.queryByText(/still counting/)).not.toBeInTheDocument();
});
