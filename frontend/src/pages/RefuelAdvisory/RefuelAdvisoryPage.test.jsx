import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import RefuelAdvisoryPage from './RefuelAdvisoryPage';
import { RefuelAdvisoryService } from './RefuelAdvisoryService';

vi.mock('./RefuelAdvisoryService', () => ({
  RefuelAdvisoryService: { getAdvisories: vi.fn() },
}));

const advisories = Array.from({ length: 30 }, (_, i) => ({
  _id: `a${i + 1}`,
  registrationNumber: `WB${String(i + 1).padStart(2, '0')}T0001`,
  pctFull: 40,
  estimatedRangeKm: 300,
  status: 'OK',
  litresToFull: 120,
  estimatedFillCostInr: 11000,
}));

beforeEach(() => {
  vi.clearAllMocks();
  RefuelAdvisoryService.getAdvisories.mockResolvedValue({
    success: true,
    advisories,
    summary: { count: 30, OK: 30, REFUEL_SOON: 0, CRITICAL: 0 },
  });
});

describe('Refuel advisory', () => {
  it('asks for the whole fleet and pages it 25 rows at a time', async () => {
    render(<RefuelAdvisoryPage />);

    expect(await screen.findByText('WB01T0001')).toBeInTheDocument();
    expect(RefuelAdvisoryService.getAdvisories).toHaveBeenCalledWith(
      { limit: 500 },
      expect.any(AbortSignal),
    );
    expect(screen.getByText('WB25T0001')).toBeInTheDocument();
    expect(screen.queryByText('WB26T0001')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Next Page'));
    expect(screen.getByText('WB26T0001')).toBeInTheDocument();
    expect(screen.getByText('WB30T0001')).toBeInTheDocument();
    expect(screen.queryByText('WB01T0001')).not.toBeInTheDocument();
  });

  it('starts again at page 1 when the status filter changes', async () => {
    render(<RefuelAdvisoryPage />);
    await screen.findByText('WB01T0001');
    fireEvent.click(screen.getByTitle('Next Page'));
    expect(screen.getByText('WB26T0001')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Critical' }));
    expect(RefuelAdvisoryService.getAdvisories).toHaveBeenLastCalledWith(
      { status: 'CRITICAL', limit: 500 },
      expect.any(AbortSignal),
    );
    expect(await screen.findByText('WB01T0001')).toBeInTheDocument();
  });
});
