import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import NdHealthCard from './NdHealthCard';
import NdDowntimeCard from './NdDowntimeCard';
import NdRefuelCard from './NdRefuelCard';

describe('Owner digest missing readings', () => {
  it('does not infer a score from a known grade', () => {
    render(<NdHealthCard healthScore={{ grade: 'B', score: null }} />);
    expect(screen.getByText('Grade B')).toBeTruthy();
    expect(screen.getByText('Not measured yet')).toBeTruthy();
    expect(screen.queryByText('0/100')).toBeNull();
  });
  it('lists every truck’s mileage, a dash for the ones not measured', () => {
    render(
      <NdHealthCard
        healthScore={{ grade: 'B', score: 84 }}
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
    expect(screen.getByText('1 of 2 trucks measured')).toBeTruthy();
  });
  it('shows no mileage list when efficiency was not returned', () => {
    render(<NdHealthCard healthScore={{ grade: 'B', score: 84 }} />);
    expect(screen.queryByText('Fleet mileage')).toBeNull();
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
