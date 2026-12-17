import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TelematicsCharts from './TelematicsCharts';

const truck = (plate, odometerKm, kmPerL, gpsKm = odometerKm * 0.92) => ({
  registrationNumber: plate,
  odometerKm,
  gpsKm,
  kmPerL,
  fuelL: odometerKm / kmPerL,
});

const fleet = [
  truck('WB11A1', 1000, 2.0),
  truck('WB11A2', 1100, 2.1),
  truck('WB11A3', 1050, 2.2),
  truck('WB11A4', 950, 2.1),
  truck('WB11A5', 1200, 2.0),
  truck('WB11B1', 500, 5.0),
  truck('WB11B2', 450, 5.2),
  truck('WB11B3', 550, 4.9),
  truck('WB11C1', 200, 3.0),
  truck('WB11C2', 250, 3.1),
  truck('WB11C3', 180, 2.9),
  truck('WB11LOW', 1150, 0.9),
  truck('WB11ODO', 230, 3.0, 100),
];

describe('TelematicsCharts', () => {
  it('groups the trucks, names the one far from its group, and counts each in the legend', () => {
    render(<TelematicsCharts rows={fleet} />);
    const mileage = screen.getByRole('region', { name: 'Mileage against distance' });
    expect(mileage).toHaveTextContent('WB11LOW');
    expect(mileage).toHaveTextContent('Far from its group1');
    expect(mileage).toHaveTextContent(/Group 3 · 5\.03 km\/L · 500 km avg/);
    const distance = screen.getByRole('region', { name: 'GPS distance against odometer' });
    expect(distance).toHaveTextContent('WB11ODO');
    expect(distance).toHaveTextContent('Off by more than 25%1');
  });

  it('shows a truck’s figures on focus, for keyboard users too', () => {
    render(<TelematicsCharts rows={fleet} />);
    const dot = screen.getAllByRole('img', { name: /^WB11A1: 2 km\/L/ })[0];
    fireEvent.focus(dot);
    expect(screen.getAllByText('WB11A1').length).toBeGreaterThan(0);
  });

  it('says what is missing when no truck has distance and diesel', () => {
    render(<TelematicsCharts rows={[]} />);
    expect(screen.getByText('No truck has distance and diesel in these dates')).toBeInTheDocument();
  });
});
