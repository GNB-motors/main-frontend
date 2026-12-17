import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import TelematicsCharts from './TelematicsCharts';

const truck = (plate, odometerKm, kmPerL, modelFamily, gpsKm = odometerKm * 0.92) => ({
  registrationNumber: plate,
  modelFamily,
  odometerKm,
  gpsKm,
  kmPerL,
  fuelL: odometerKm / kmPerL,
});

const fleet = [
  truck('WB11A1', 1000, 2.0, 'Tata 4830'),
  truck('WB11A2', 1100, 2.1, 'Tata 4830'),
  truck('WB11A3', 1050, 2.2, 'Tata 4830'),
  truck('WB11A4', 950, 2.1, 'Tata 4830'),
  truck('WB11A5', 1200, 2.0, 'Tata 4830'),
  truck('WB11LOW', 1150, 0.9, 'Tata 4830'),
  truck('WB11B1', 500, 5.0, 'Tata 1916'),
  truck('WB11B2', 450, 5.2, 'Tata 1916'),
  truck('WB11B3', 550, 4.9, 'Tata 1916'),
  truck('WB11C1', 200, 3.0, 'Tata 4832'),
  truck('WB11C2', 250, 3.1, null),
  truck('WB11ODO', 230, 3.0, 'Tata 4225', 100),
];

describe('TelematicsCharts', () => {
  it('draws one panel per truck model and rings a truck only against its own model', () => {
    render(<TelematicsCharts rows={fleet} />);
    const mileage = screen.getByRole('region', { name: 'Mileage by truck model' });
    expect(mileage).toHaveTextContent('Far from its model1');
    const t4830 = screen.getByRole('region', { name: 'Tata 4830' });
    expect(t4830).toHaveTextContent('6 trucks · median 2.05 km/L · 1 far from the rest');
    expect(t4830).toHaveTextContent('WB11LOW');
    const t1916 = screen.getByRole('region', { name: 'Tata 1916' });
    expect(t1916).toHaveTextContent('3 trucks · median 5 km/L · too few to compare');
    // A model with one truck and a truck without a model share the last panel.
    const other = screen.getByRole('region', { name: 'Other models' });
    expect(other).toHaveTextContent('3 trucks');
    const distance = screen.getByRole('region', { name: 'GPS distance against odometer' });
    expect(distance).toHaveTextContent('WB11ODO');
    expect(distance).toHaveTextContent('Off by more than 25%1');
  });

  it('names the model of a truck in the "Other models" panel', () => {
    render(<TelematicsCharts rows={fleet} />);
    const other = screen.getByRole('region', { name: 'Other models' });
    expect(
      within(other).getByRole('img', { name: /^WB11C2: .*Model not recorded/ }),
    ).toBeInTheDocument();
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
