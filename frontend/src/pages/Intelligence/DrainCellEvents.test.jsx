import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import DrainCellEvents from './DrainCellEvents';

describe('DrainCellEvents', () => {
  it('links a drop to its trip, and says so when it was on none', () => {
    render(
      <MemoryRouter>
        <DrainCellEvents
          onClear={vi.fn()}
          cell={{
            events: 2,
            records: [
              {
                id: 'e1',
                registrationNumber: 'WB11S6162',
                startAt: '2026-11-15T13:40:00.000Z',
                source: 'PARKED',
                litres: 20,
                trip: { id: 't1' },
              },
              {
                id: 'e2',
                registrationNumber: 'WB11S6162',
                startAt: '2026-11-16T13:40:00.000Z',
                source: 'PARKED',
                litres: 9,
              },
            ],
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Open the trip →' })).toHaveAttribute(
      'href',
      '/auto-trips/t1',
    );
    expect(screen.getByText('Not on a trip')).toBeInTheDocument();
  });
});
