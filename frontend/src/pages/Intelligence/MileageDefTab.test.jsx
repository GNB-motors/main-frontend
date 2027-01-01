import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('./IntelligenceService', () => ({
  default: { getMileage: vi.fn() },
}));

import IntelligenceService from './IntelligenceService';
import MileageDefTab from './MileageDefTab';

const band = { min: 3, max: 6 };
// Rows as GET /api/fleet-view/mileage/telematics returns them.
const truck = (registrationNumber, row) => ({
  registrationNumber,
  hasData: true,
  odometerKm: 1000,
  kmPerL: null,
  defConsumedL: null,
  defToFuelRatioPct: null,
  defMatchedFuelL: null,
  defReported: null,
  defBand: band,
  ...row,
});
const good = truck('WB11F6762', {
  odometerKm: 4200,
  kmPerL: 3.9,
  defConsumedL: 40,
  defToFuelRatioPct: 3.7,
  defMatchedFuelL: 1080,
  defReported: true,
});
const low = truck('WB11A1111', {
  odometerKm: 3000,
  kmPerL: 2.6,
  defConsumedL: 4,
  defToFuelRatioPct: 0.4,
  defMatchedFuelL: 1150,
  defReported: true,
});
const noDef = truck('WB11F7862', {
  kmPerL: 2.87,
  defConsumedL: 0,
  defToFuelRatioPct: 0,
  defMatchedFuelL: 432.5,
  defReported: false,
});
const mileage = {
  trucks: [good, low, noDef],
  cycles: [{ registrationNumber: 'WB11F 6762', km: 900, kmPerL: 3.1, usualKmPerL: 3.6 }],
  cyclesFailed: false,
};

describe('MileageDefTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    IntelligenceService.getMileage.mockResolvedValue(mileage);
  });

  it('shows the best and the worst km/L', async () => {
    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    const best = (await screen.findByText('Best km/L')).closest('section');
    const worst = screen.getByText('Lowest km/L').closest('section');
    expect(within(best).getByText('3.9 km/L')).toBeInTheDocument();
    expect(within(worst).getByText('2.6 km/L')).toBeInTheDocument();
    expect(within(best).getByText('usual 3.6 km/L')).toBeInTheDocument();
  });

  it('shows the DEF readings outside the normal band', async () => {
    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByText('DEF use outside the normal band')).toBeInTheDocument();
    expect(screen.getByText('0.4% of diesel')).toBeInTheDocument();
    expect(screen.getByText('normal 3%–6%')).toBeInTheDocument();
    expect(screen.getByText(/DEF may not be dosed/)).toBeInTheDocument();
    expect(screen.getByText('4 L DEF for 1150 L diesel')).toBeInTheDocument();
  });

  it('does not call a feed that sends no DEF an outlier', async () => {
    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/1 truck burned diesel but/)).toBeInTheDocument();
    expect(screen.getByText('of 2 judged')).toBeInTheDocument();
    expect(screen.queryByText('0% of diesel')).not.toBeInTheDocument();
  });

  it('uses a full-tank cycle for a truck that sent no fuel report, and says so', async () => {
    IntelligenceService.getMileage.mockResolvedValue({
      trucks: [truck('WB11F6762', { odometerKm: 1200 })],
      cycles: mileage.cycles,
    });
    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    const best = (await screen.findByText('Best km/L')).closest('section');
    expect(within(best).getByText('3.1 km/L')).toBeInTheDocument();
    expect(within(best).getByText('Full-tank cycle')).toBeInTheDocument();
    expect(within(best).getByText('900 km')).toBeInTheDocument();
  });

  it('says why there is no figure instead of an empty table', async () => {
    IntelligenceService.getMileage.mockResolvedValue({
      trucks: [truck('A', {}), truck('B', { hasData: false, odometerKm: null })],
      cycles: [],
    });
    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(/1 of 2 trucks sent readings, but none sent an engine fuel report/),
    ).toBeInTheDocument();
  });

  it('says so when only the full-tank cycles could not be loaded', async () => {
    IntelligenceService.getMileage.mockResolvedValue({
      ...mileage,
      cycles: [],
      cyclesFailed: true,
    });
    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/full-tank cycles could not be loaded/)).toBeInTheDocument();
    expect(screen.getByText('Best km/L')).toBeInTheDocument();
  });

  it('says No truck judged when no truck has DEF data', async () => {
    IntelligenceService.getMileage.mockResolvedValue({ trucks: [noDef], cycles: [] });

    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByText('No truck judged')).toBeInTheDocument();
    expect(screen.queryByText('of 0 judged')).not.toBeInTheDocument();
  });

  it('says every reading was normal when they all are', async () => {
    IntelligenceService.getMileage.mockResolvedValue({ trucks: [good], cycles: [] });

    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('No truck that reports DEF was outside the normal band (1 judged).'),
    ).toBeInTheDocument();
  });

  it('ends with a way into the full Mileage page', async () => {
    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    const link = await screen.findByRole('link', { name: /Open Mileage/ });
    expect(link.getAttribute('href')).toContain('/mileage?');
    expect(link.getAttribute('href')).toContain('from=2026-10-27');
    expect(link.getAttribute('href')).toContain('to=2026-11-02');
    expect(link.getAttribute('href')).toContain('subtab=completed');
  });

  it('says the endpoint is still being built on a 404', async () => {
    IntelligenceService.getMileage.mockRejectedValue({ status: 404 });

    render(
      <MemoryRouter>
        <MileageDefTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText(/is being built/)).toBeInTheDocument());
  });
});
