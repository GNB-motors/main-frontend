import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CruiseTab from './CruiseTab';
import IntelligenceService from './IntelligenceService';

vi.mock('./IntelligenceService', () => ({ default: { getCruiseShare: vi.fn() } }));

const show = (data, props = {}) => {
  IntelligenceService.getCruiseShare.mockResolvedValue(data);
  render(<CruiseTab from="2026-12-19" to="2026-12-25" {...props} />);
};

describe('CruiseTab', () => {
  beforeEach(() => vi.clearAllMocks());

  it('says the provider sends no gear when no truck can be judged', async () => {
    show({ items: [], coverage: { trucksWithEngineData: 110, trucksSendingGear: 0 } });
    expect(await screen.findByText(/sends engine readings but no gear number/)).toBeInTheDocument();
  });

  it('names the truck when one truck is chosen', async () => {
    show(
      { items: [], coverage: { trucksWithEngineData: 1, trucksSendingGear: 0 } },
      { vehicle: 'WB01AB8001' },
    );
    expect(
      await screen.findByText(/WB01AB8001 sends engine readings but no gear/),
    ).toBeInTheDocument();
  });

  it('says how many trucks the list leaves out', async () => {
    show({
      items: [{ registrationNumber: 'WB11S1962', drivingMinutes: 1251, cruisePct: 69.4 }],
      coverage: { trucksWithEngineData: 115, trucksSendingGear: 5 },
    });
    expect(await screen.findByText('WB11S1962')).toBeInTheDocument();
    expect(
      screen.getByText(/5 of 115 trucks with engine readings send a gear/),
    ).toBeInTheDocument();
  });

  it('keeps the plain message when there were no readings, or the server is older', async () => {
    show({ items: [] });
    expect(await screen.findByText(/No consecutive engine readings/)).toBeInTheDocument();
  });
});
