import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/OwnerValueService', () => ({
  default: {
    getDigest: vi.fn(async () => ({
      healthScore: { grade: 'B', score: 74 },
      downtimeRisk: null,
      fleetCalendar: { vehicles: [] },
      refuellingToday: null,
    })),
  },
}));
vi.mock('./sections/NdCalendarCard.jsx', () => ({ default: () => <div>calendar</div> }));
vi.mock('./sections/NdRefuelCard.jsx', () => ({ default: () => <div>refuelling</div> }));

const DigestOwnerExtras = (await import('./DigestOwnerExtras')).default;

describe('DigestOwnerExtras', () => {
  it('draws fleet health, the calendar and refuelling in the normal digest', async () => {
    render(
      <MemoryRouter>
        <DigestOwnerExtras />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Grade B')).toBeTruthy();
    expect(screen.getByText('74/100')).toBeTruthy();
    expect(screen.getByText('calendar')).toBeTruthy();
    expect(screen.getByText('refuelling')).toBeTruthy();
  });
});
