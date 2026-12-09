import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import NdMileageCard from './NdMileageCard';
import NdDowntimeCard from './NdDowntimeCard';
import NdRefuelCard from './NdRefuelCard';

describe('Owner digest missing readings', () => {
  it('lists every truck’s mileage, a dash for the ones not measured', () => {
    render(
      <NdMileageCard
        efficiency={{
          fleetKmpl: 4.9,
          vehicles: [
            { registrationNumber: 'WB11A1111', model: 'Tata', kmpl: 3.2 },
            { registrationNumber: 'WB11B2222', model: null, kmpl: null },
          ],
        }}
      />,
    );
    expect(screen.getByText('WB11A1111')).toBeTruthy();
    expect(screen.getByText('3.2 km/L')).toBeTruthy();
    expect(screen.getByText('WB11B2222')).toBeTruthy();
    // the unmeasured truck shows a dash, not a zero
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.queryByText(/trucks measured/)).toBeNull();
    expect(screen.queryByText('Fleet mileage')).toBeNull();
  });
  it('shows no mileage list when efficiency was not returned', () => {
    render(<NdMileageCard />);
    expect(screen.queryByText('Fleet mileage')).toBeNull();
    expect(screen.getByText('Mileage is not available.')).toBeTruthy();
  });
  it('distinguishes unavailable downtime from no trucks needing service', () => {
    render(<NdDowntimeCard downtime={null} />);
    expect(screen.getByText('Downtime risk is not available')).toBeTruthy();
    expect(screen.queryByText('No truck is due for service')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
  });
  it('explains a partial cost beside the visible reading', () => {
    render(
      <NdDowntimeCard
        downtime={{ vehicles: [], totalExposureInr: 1200, totalExposurePartial: true }}
      />,
    );
    expect(screen.getByText('Partial total; some exposure is unknown')).toBeTruthy();
  });
  it('distinguishes unavailable refuelling from an empty recorded day', () => {
    render(<NdRefuelCard data={null} />);
    expect(screen.getByText('Refuelling is not available')).toBeTruthy();
    expect(screen.queryByText('No fills recorded today')).toBeNull();
  });
});
