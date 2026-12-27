import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import CheckList from './CheckList';

// Every check the server writes on a receipt.
const CHECK_CODES = [
  'LITRES_MATCH',
  'ACCOUNTED_MATCH',
  'READINGS_CONFLICT',
  'PHOTO_COPY',
  'ODOMETER_ORDER',
  'KM_MATCH',
  'MILEAGE_MATH',
  'PUMP_MATH',
  'TIME_PRESENT',
  'TRUCK_ONE',
  'FUEL_TYPE',
  'NOT_DUPLICATE',
  'POSSIBLE_REPEAT',
  'TELEMATICS_RISE',
  'FULL_TANK_SEEN',
];

describe('CheckList', () => {
  it('has plain words for every check, never the code', () => {
    const { container } = render(<CheckList rows={CHECK_CODES.map((name) => ({ name }))} />);
    expect(container.textContent).not.toMatch(/[A-Z]{2,}_[A-Z]/);
  });

  it('says the result in words', () => {
    render(
      <CheckList
        rows={[
          { name: 'TRUCK_ONE' },
          { name: 'LITRES_MATCH', bad: true },
          { name: 'PUMP_MATH', unknown: true },
        ]}
      />,
    );
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'One certain truckPassed',
      'Litres in the message and on the pumpNeeds a look',
      'Litres × rate = amountCould not check',
    ]);
  });
});
